"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "../db/client";
import { requestCtx } from "../auth/session";
import { attempt, currentActor } from "../auth/guard";
import type { FormState } from "../auth/actions";
import { BusinessError } from "../auth/actor";
import { rateLimit } from "../auth/service";
import { fieldErrors } from "../auth/validation";
import { parseLkr } from "../lib/money";
import { encryptionKey } from "../env";
import * as svc from "./service";
import { customerSchema, idempotencyKey, manualSchema } from "./validation";
import type { GroupAction } from "./machine";

/** A cart line as the browser has it: shop handle (or null), variant, quantity and the price it showed, in rupees. */
type BrowserLine = { shop: string | null; variantId: string; qty: number; price?: number };
export type QuoteLine = { shop: string | null; variantId: string; ok: boolean; problem: svc.PricedLine["problem"]; price: number | null; available: number; delivery: number | null };
export type CheckoutState = FormState & { cart?: QuoteLine[]; next?: string };

function readLines(raw: unknown): svc.CartLineInput[] {
  if (!Array.isArray(raw) || raw.length > 50) throw new BusinessError("Your cart couldn't be read. Refresh the page and try again.", "invalid");
  return raw.map((x: BrowserLine) => ({
    shop: typeof x?.shop === "string" ? x.shop : null,
    variantId: String(x?.variantId ?? ""),
    qty: Number(x?.qty),
    shownCents: typeof x?.price === "number" ? parseLkr(x.price.toFixed(2)) ?? undefined : undefined,
  }));
}

/** `standard`: Gloma Online's delivery charge, used by products without their own. */
const toQuote = (standard: number | null) => (l: svc.PricedLine): QuoteLine => ({ shop: l.shop, variantId: l.variantId, ok: l.ok, problem: l.problem, price: l.priceCents === null ? null : l.priceCents / 100, available: l.available,
  delivery: standard === null ? null : (l.product?.deliveryChargeCents ?? standard) / 100 });

/** Current price and stock for the cart's lines, so the checkout shows what the order will really cost. */
export async function quoteCartAction(lines: BrowserLine[]): Promise<QuoteLine[]> {
  try {
    const db = await getDb();
    const ctx = await requestCtx();
    if (!(await rateLimit(db, `quote:ip:${ctx.ip ?? "?"}`, 120, 3600_000))) return [];
    const [priced, s] = await Promise.all([svc.priceLines(db, readLines(lines).map(({ shownCents: _, ...l }) => l)), svc.deliverySettings(db)]);
    return priced.map(toQuote(s.chargeCents));
  } catch { return []; }
}

export async function placeOrderAction(_: CheckoutState, fd: FormData): Promise<CheckoutState> {
  const db = await getDb();
  const ctx = await requestCtx();
  if (!(await rateLimit(db, `checkout:ip:${ctx.ip ?? "?"}`, 20, 3600_000))) return { error: "Too many orders from this network. Please try again later." };
  const customer = customerSchema.safeParse(Object.fromEntries(["customerName", "customerPhone", "customerPhone2", "address", "city", "district", "postalCode", "deliveryInstructions", "customerEmail"].map((k) => [k, String(fd.get(k) ?? "")])));
  if (!customer.success) return { error: "Check the highlighted fields.", fields: fieldErrors(customer.error) };
  const key = idempotencyKey.safeParse(String(fd.get("idempotencyKey") ?? ""));
  if (!key.success) return { error: "Refresh the page and try again." };
  try {
    let lines: svc.CartLineInput[];
    try { lines = readLines(JSON.parse(String(fd.get("lines") ?? "[]"))); } catch (e) { if (e instanceof BusinessError) throw e; throw new BusinessError("Your cart couldn't be read. Refresh the page and try again.", "invalid"); }
    const r = await svc.placeCheckout(db, { lines, customer: customer.data, idempotencyKey: key.data, shownDeliveryCents: parseLkr(String(fd.get("shownDelivery") ?? "")) ?? undefined }, encryptionKey(), ctx);
    return { done: true, next: `/orders/${r.key}` };
  } catch (e) {
    if (e instanceof svc.CartChanged) return { error: e.message, code: e.code, cart: e.lines.map(toQuote((await svc.deliverySettings(db)).chargeCents)) };
    if (e instanceof BusinessError) return { error: e.message, code: e.code };
    console.error("[checkout]", e);
    return { error: "Something went wrong and the order was not placed. Please try again." };
  }
}

const sellerPaths = (orderId?: string) => {
  revalidatePath("/seller/orders");
  if (orderId) revalidatePath(`/seller/orders/${orderId}`);
  revalidatePath("/admin/orders", "layout");
  revalidatePath("/supplier/orders", "layout");
};

export async function manualOrderAction(_: FormState, fd: FormData): Promise<FormState & { next?: string }> {
  return attempt(async () => {
    const actor = await currentActor("seller.orders.manage");
    const parsed = manualSchema.safeParse(Object.fromEntries(["customerName", "customerPhone", "customerPhone2", "address", "city", "district", "postalCode", "deliveryInstructions", "customerEmail", "channel", "senderName", "senderPhone", "senderAddress", "sellerNote", "idempotencyKey"].map((k) => [k, String(fd.get(k) ?? "")])));
    if (!parsed.success) return { error: "Check the highlighted fields.", fields: fieldErrors(parsed.error) };
    let raw: unknown;
    try { raw = JSON.parse(String(fd.get("lines") ?? "[]")); } catch { raw = null; }
    if (!Array.isArray(raw) || raw.length > 20) throw new BusinessError("Add the products again.", "invalid", "lines");
    const lines = raw.map((x: { variantId?: unknown; qty?: unknown; price?: unknown }) => {
      const priceCents = parseLkr(String(x?.price ?? ""));
      if (!priceCents) throw new BusinessError("Enter each selling price in rupees, e.g. 3500.", "invalid", "lines");
      return { variantId: String(x?.variantId ?? ""), qty: Number(x?.qty), priceCents };
    });
    const { idempotencyKey: key, channel, sellerNote, senderName, senderPhone, senderAddress, ...customer } = parsed.data;
    const method = String(fd.get("paymentMethod") ?? "cod");
    let payment: Parameters<typeof svc.createManualOrder>[3]["payment"] = { method: "cod" };
    if (method === "balance") payment = { method: "balance" };
    else if (method === "bank_transfer") {
      const f = fd.get("slip");
      if (!(f instanceof File) || f.size === 0) throw new BusinessError("Upload the bank slip.", "invalid", "slip");
      if (f.size > 10 * 1024 * 1024) throw new BusinessError("The slip can be up to 10 MB.", "invalid", "slip");
      payment = { method: "bank_transfer", slip: Buffer.from(await f.arrayBuffer()), reference: String(fd.get("paymentReference") ?? "").slice(0, 60) || null };
    } else if (method !== "cod") throw new BusinessError("Choose who pays.", "invalid", "payment");
    const o = await svc.createManualOrder(await getDb(), actor, String(fd.get("shopId")), { channel, customer, sender: { senderName, senderPhone, senderAddress }, sellerNote, idempotencyKey: key, lines, payment }, encryptionKey(), await requestCtx());
    sellerPaths(o.id);
    return { done: true, next: `/seller/orders/${o.id}?created=1` };
  });
}

export async function orderAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    const actor = await currentActor();
    const db = await getDb();
    const ctx = await requestCtx();
    const id = String(fd.get("orderId") ?? "");
    const reason = String(fd.get("reason") ?? "");
    const op = String(fd.get("op") ?? "");
    if (op === "confirm") {
      // source_<groupId> = supplier | smarttime: who ships each parcel, chosen by Gloma Online staff when approving.
      const sources: Record<string, svc.Source> = {};
      for (const [k, v] of fd.entries()) {
        const m = /^source_([0-9a-f-]{36})$/.exec(k);
        if (m) sources[m[1]] = v === "smarttime" ? "smarttime" : "supplier";
      }
      await svc.confirmOrder(db, actor, id, ctx, sources);
    }
    else if (op === "cancel") await svc.cancelOrder(db, actor, id, reason, ctx);
    else if (op === "hold") await svc.holdOrder(db, actor, id, reason, ctx);
    else if (op === "resume") await svc.resumeOrder(db, actor, id, ctx);
    else throw new BusinessError("Unknown action.");
    sellerPaths(id);
    revalidatePath(`/admin/orders/${id}`);
    revalidatePath("/admin/warehouse", "layout");
    return { done: true, code: { confirm: "Approved. Stock is reserved and the parcel is in its packing queue.", cancel: "Order cancelled.", hold: "Order put on hold.", resume: "Order resumed." }[op] };
  });
}

export async function groupAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    const actor = await currentActor();
    const id = String(fd.get("groupId") ?? "");
    await svc.advanceGroup(await getDb(), actor, id, String(fd.get("step") ?? "") as GroupAction, await requestCtx());
    revalidatePath("/supplier", "layout");
    revalidatePath("/seller/orders", "layout");
    revalidatePath("/admin/orders", "layout");
    revalidatePath("/admin/warehouse", "layout");
    return { done: true, code: "saved" };
  });
}

export async function deliverySettingsAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    const actor = await currentActor("settings.manage");
    const cost = parseLkr(String(fd.get("cost") ?? ""));
    const charge = parseLkr(String(fd.get("charge") ?? ""));
    if (cost === null) throw new BusinessError("Enter the courier cost in rupees, e.g. 350.", "invalid", "cost");
    if (charge === null) throw new BusinessError("Enter the delivery charge in rupees, or 0.", "invalid", "charge");
    await svc.setDeliverySettings(await getDb(), actor, { costCents: cost, chargeCents: charge }, await requestCtx());
    revalidatePath("/admin/couriers");
    return { done: true, code: "saved" };
  });
}

export async function checkPaymentAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    const id = String(fd.get("orderId") ?? "");
    const decision = fd.get("decision") === "accept" ? "accept" : "reject";
    await svc.checkPayment(await getDb(), await currentActor("orders.support"), id, decision, String(fd.get("reason") ?? ""), await requestCtx());
    revalidatePath(`/admin/orders/${id}`);
    revalidatePath("/admin/orders");
    return { done: true, code: decision === "accept" ? "Payment accepted. You can approve the order now." : "Payment turned down; the order is cancelled." };
  });
}

export async function bankDetailsAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    const g = (k: string) => String(fd.get(k) ?? "");
    await svc.setBankDetails(await getDb(), await currentActor("settings.manage"), { bank: g("bank"), branch: g("branch"), name: g("name"), number: g("number") }, await requestCtx());
    revalidatePath("/admin/finance");
    return { done: true, code: "Saved." };
  });
}
