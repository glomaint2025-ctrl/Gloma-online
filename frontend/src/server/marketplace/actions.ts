"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "../db/client";
import { requestCtx } from "../auth/session";
import { attempt, currentActor } from "../auth/guard";
import type { FormState } from "../auth/actions";
import { BusinessError } from "../auth/actor";
import { fieldErrors } from "../auth/validation";
import { parseLkr } from "../lib/money";
import { newKey, processShopImage, storage } from "../lib/files";
import * as svc from "./service";
import * as shop from "./shop";

/** Prices arrive as a JSON list of { variantId, price } with the price typed in rupees; converted to cents here. */
function parsePrices(fd: FormData): svc.PriceInput[] {
  let raw: unknown;
  try { raw = JSON.parse(String(fd.get("prices") ?? "[]")); } catch { raw = null; }
  if (!Array.isArray(raw) || raw.length > 100) throw new BusinessError("Set your prices again.", "invalid", "prices");
  return raw.map((x) => {
    const variantId = String((x as { variantId?: unknown }).variantId ?? "");
    const price = parseLkr(String((x as { price?: unknown }).price ?? ""));
    if (!/^[0-9a-f-]{36}$/.test(variantId)) throw new BusinessError("Set your prices again.", "invalid", "prices");
    if (!price) throw new BusinessError("Enter each price in rupees, e.g. 3500 or 3499.50.", "invalid", "prices");
    return { variantId, priceCents: price };
  });
}

const refresh = (handle?: string) => {
  revalidatePath("/seller/products");
  revalidatePath("/shop", "layout");
  if (handle) revalidatePath(`/s/${handle}`, "layout");
};

export async function addListingAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    const actor = await currentActor("seller.products.manage");
    await svc.addListing(await getDb(), actor, String(fd.get("shopId")), String(fd.get("productId")), parsePrices(fd), await requestCtx());
    refresh(String(fd.get("handle") ?? ""));
    return { done: true, code: "Added to your shop." };
  });
}

/** "" = no limit; otherwise a whole number 0–100000. */
function limitOf(raw: string): number | null {
  const t = raw.trim();
  if (!t) return null;
  if (!/^\d{1,6}$/.test(t) || Number(t) > 100000) throw new BusinessError("Stock to show is a whole number, or leave it empty.", "invalid", "stockLimit");
  return Number(t);
}

export async function updateListingAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    const actor = await currentActor("seller.products.manage");
    await svc.updateListing(await getDb(), actor, String(fd.get("listingId")), {
      prices: parsePrices(fd),
      title: String(fd.get("title") ?? "").slice(0, 160),
      description: String(fd.get("description") ?? "").slice(0, 5000),
      featured: fd.get("featured") === "on",
      stockLimit: fd.has("stockLimit") ? limitOf(String(fd.get("stockLimit") ?? "")) : undefined,
    }, await requestCtx());
    refresh(String(fd.get("handle") ?? ""));
    return { done: true, code: "Saved." };
  });
}

export async function removeListingAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    await svc.removeListing(await getDb(), await currentActor("seller.products.manage"), String(fd.get("listingId")), await requestCtx());
    refresh(String(fd.get("handle") ?? ""));
  });
}

export async function saveShopSettingsAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    const actor = await currentActor("seller.shop.manage");
    const keys = Object.keys(shop.shopSettingsSchema.shape) as (keyof shop.ShopSettings)[];
    const parsed = shop.shopSettingsSchema.safeParse(Object.fromEntries(keys.map((k) => [k, String(fd.get(k) ?? "")])));
    if (!parsed.success) return { error: "Check the highlighted fields.", fields: fieldErrors(parsed.error) };
    const r = await shop.updateShopSettings(await getDb(), actor, String(fd.get("shopId")), parsed.data, await requestCtx());
    revalidatePath("/seller", "layout");
    refresh(String(fd.get("handle") ?? ""));
    if (r.moved) refresh(r.handle);
    return r.moved ? { done: true, code: `moved:${r.handle}` } : { done: true };
  });
}

export async function uploadShopImageAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    const actor = await currentActor("seller.shop.manage");
    const kind = fd.get("kind") === "cover" ? "cover" : "logo";
    const file = fd.get("file");
    if (!(file instanceof File) || file.size === 0) throw new BusinessError("Choose an image.", "invalid", "file");
    const img = await processShopImage(Buffer.from(await file.arrayBuffer()), kind);
    const key = newKey("shops", "webp");
    await storage.put(key, img.data);
    let old: string | null;
    try { old = await shop.setShopImage(await getDb(), actor, String(fd.get("shopId")), kind, key, await requestCtx()); }
    catch (e) { await storage.remove(key); throw e; }
    if (old) await storage.remove(old);
    revalidatePath("/seller/shop");
    refresh(String(fd.get("handle") ?? ""));
    return { done: true };
  });
}

export async function removeShopImageAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    const actor = await currentActor("seller.shop.manage");
    const kind = fd.get("kind") === "cover" ? "cover" : "logo";
    const old = await shop.setShopImage(await getDb(), actor, String(fd.get("shopId")), kind, null, await requestCtx());
    if (old) await storage.remove(old);
    revalidatePath("/seller/shop");
    refresh(String(fd.get("handle") ?? ""));
  });
}

/** Saves or forgets a supplier on the catalogue. Returns whether it is saved, or an error to show. */
export async function saveSupplierAction(shopId: string, organizationId: string, save: boolean): Promise<{ saved?: boolean; error?: string }> {
  const r = await attempt(async () => {
    const saved = await svc.setSavedSupplier(await getDb(), await currentActor("seller.access"), String(shopId), String(organizationId), !!save);
    return { done: true, code: saved ? "saved" : "forgotten" };
  });
  if (r.error) return { error: r.error };
  return { saved: r.code === "saved" };
}

/**
 * The company price ("you pay") of these variants, for the Reseller view on shop pages. Shop pages are public and
 * never carry it, so the signed-in reseller's browser asks for it here. Anyone else gets nothing.
 */
export async function smartPricesAction(variantIds: string[]): Promise<Record<string, number>> {
  const { viewerSeesSmart } = await import("./viewer");
  if (!(await viewerSeesSmart())) return {};
  const ids = [...new Set((Array.isArray(variantIds) ? variantIds : []).map(String))].filter((x) => /^[0-9a-f-]{36}$/.test(x)).slice(0, 400);
  if (!ids.length) return {};
  const { productVariants } = await import("../db/schema");
  const { inArray } = await import("drizzle-orm");
  const rows = await (await getDb()).select({ id: productVariants.id, smart: productVariants.smartCents }).from(productVariants).where(inArray(productVariants.id, ids));
  return Object.fromEntries(rows.filter((r) => r.smart !== null).map((r) => [r.id, r.smart! / 100]));
}
