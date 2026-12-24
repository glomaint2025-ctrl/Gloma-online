/**
 * Orders: checkout, manual orders, confirmation with stock reservation, cancellation, hold, and the supplier's
 * picking → packing → dispatch steps. Every price is worked out here from the database; the browser's figures are
 * only compared, never used. Each change runs in one transaction with the order row locked, and writes an entry to
 * the append-only order history.
 *
 * Stock: confirming an order reserves its units (inventory_balances.reserved, guarded so it can never exceed what is
 * on hand); cancelling before dispatch releases them; dispatch removes them from stock exactly once and writes a
 * `dispatch` stock movement.
 */
import { createHmac, randomInt } from "node:crypto";
import { and, asc, desc, eq, ilike, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import type { Db } from "../db/open";
import {
  shopHandleAliases, courierEvents, courierProviders, fulfilmentGroups, inventoryBalances, orderEvents, orderFinancials, orderItems, orders, organizations, platformSettings, productVariants, products,
  shipments, shopListings, shops, stockMovements, stockReservations, userRoles, users, warehouses, ledgerEntries,
} from "../db/schema";
import { newKey, sniffDocument, storage, UploadError } from "../lib/files";
import { audit, queueEmail, type Ctx } from "../auth/service";
import { BusinessError, need, needOrg, type Actor } from "../auth/actor";
import { AccessDenied, canAccessOrg, canAccessShop, staffCan } from "../auth/rbac";
import { sha256 } from "../lib/crypto";
import { formatLkr } from "../lib/money";
import { notifyStaff } from "../lib/notify";
import { appUrl, encryptionKey } from "../env";
import { checkSellingPrice, lowestSellingPrice } from "../pricing/engine";
import { loadSellable, marketplaceCatalogue, shopCatalogue, type Sellable, type SellableVariant } from "../marketplace/service";
import { orderCharge, orderFigures } from "./figures";
import { aggregate, anyDispatched, canOrder, GROUP_STEP, type Channel, type GroupAction, type GroupStatus, type OrderStatus } from "./machine";
import type { CustomerInput, SenderInput } from "./validation";
import { orderShipments } from "../logistics/views";
import { trackingLink } from "../logistics/shipping";
import { alertsForOrder } from "../admin/alerts";
import { SMARTTIME_WAREHOUSE } from "../warehouse/service";

export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Order = typeof orders.$inferSelect;
const MAX_LINES = 20, MAX_QTY = 20;

// ---------------------------------------------------------------- settings

export const SETTING = { deliveryCost: "delivery.cost_cents", deliveryCharge: "delivery.customer_charge_cents", bank: "payment.bank_details" } as const;

/** Where resellers send a bank transfer for their own orders. Set by Gloma Online in Admin > Finance. */
export type BankDetails = { bank: string; branch: string; name: string; number: string };
export async function bankDetails(db: Db | Tx): Promise<BankDetails | null> {
  const [r] = await db.select().from(platformSettings).where(eq(platformSettings.key, SETTING.bank));
  const v = r?.value as Partial<BankDetails> | undefined;
  return v && typeof v.bank === "string" && typeof v.number === "string" && v.number ? { bank: v.bank, branch: String(v.branch ?? ""), name: String(v.name ?? ""), number: v.number } : null;
}
export async function setBankDetails(db: Db, actor: Actor, d: BankDetails, ctx: Ctx) {
  need(actor, "settings.manage");
  const clean = (s: string, max: number) => s.replace(/[\u0000-\u001F\u007F]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
  const v = { bank: clean(d.bank, 80), branch: clean(d.branch, 80), name: clean(d.name, 120), number: clean(d.number, 40) };
  if (v.bank.length < 2) throw new BusinessError("Enter the bank's name.", "invalid", "bank");
  if (v.name.length < 2) throw new BusinessError("Enter the account name.", "invalid", "name");
  if (!/^[0-9 -]{4,40}$/.test(v.number)) throw new BusinessError("Enter the account number (digits).", "invalid", "number");
  const now = ctx.now ?? new Date();
  await db.insert(platformSettings).values({ key: SETTING.bank, value: v, updatedBy: actor.userId, updatedAt: now })
    .onConflictDoUpdate({ target: platformSettings.key, set: { value: v, updatedBy: actor.userId, updatedAt: now } });
  await audit(db, ctx, "settings.bank_updated", { actor: actor.userId, metadata: { bank: v.bank } });
}
export type DeliverySettings = { costCents: number | null; chargeCents: number | null };

/** Courier cost per parcel and the delivery charge per order. Both must be set by Gloma Online before orders can be placed. */
export async function deliverySettings(db: Db | Tx): Promise<DeliverySettings> {
  const rows = await db.select().from(platformSettings).where(inArray(platformSettings.key, [SETTING.deliveryCost, SETTING.deliveryCharge]));
  const get = (k: string) => { const v = rows.find((r) => r.key === k)?.value; return typeof v === "number" && Number.isSafeInteger(v) && v >= 0 ? v : null; };
  return { costCents: get(SETTING.deliveryCost), chargeCents: get(SETTING.deliveryCharge) };
}

export async function setDeliverySettings(db: Db, actor: Actor, s: { costCents: number; chargeCents: number }, ctx: Ctx) {
  need(actor, "settings.manage");
  for (const [k, v] of [["costCents", s.costCents], ["chargeCents", s.chargeCents]] as const) {
    if (!Number.isSafeInteger(v) || v < 0 || v > 10_000_000) throw new BusinessError("Enter an amount in rupees, 0 or more.", "invalid", k);
  }
  const before = await deliverySettings(db);
  const now = ctx.now ?? new Date();
  for (const [key, value] of [[SETTING.deliveryCost, s.costCents], [SETTING.deliveryCharge, s.chargeCents]] as const) {
    await db.insert(platformSettings).values({ key, value, updatedBy: actor.userId, updatedAt: now })
      .onConflictDoUpdate({ target: platformSettings.key, set: { value, updatedBy: actor.userId, updatedAt: now } });
  }
  await audit(db, ctx, "settings.delivery_updated", { actor: actor.userId, metadata: { before, after: s } });
}

async function openSettings(db: Db | Tx) {
  const s = await deliverySettings(db);
  if (s.costCents === null || s.chargeCents === null) throw new BusinessError("Ordering isn't open yet. Please try again later.", "ordering_closed");
  return { costCents: s.costCents, chargeCents: s.chargeCents };
}

// ---------------------------------------------------------------- references and customer keys

const ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ"; // no 0/O, 1/I/L or U, so references read clearly over the phone
const newReference = () => "ST-" + Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

/** The key in the customer's order-page link. Derived from the checkout's idempotency key, so a retried checkout gets the same link. */
export const orderAccessKey = (secret: Buffer, idempotencyKey: string) => createHmac("sha256", secret).update("order-access:" + idempotencyKey).digest("base64url").slice(0, 32);

// ---------------------------------------------------------------- pricing a cart

export type CartLineInput = { shop: string | null; variantId: string; qty: number; shownCents?: number };
export type PricedLine = CartLineInput & {
  ok: boolean;
  problem: null | "unavailable" | "out_of_stock" | "not_enough" | "price_changed";
  priceCents: number | null; available: number;
  shopId: string | null; listingId: string | null;
  product: Sellable | null; variant: SellableVariant | null;
};

/** Prices every line from the database: the seller's listing price in a shop, the suggested retail price in Gloma Online's catalogue. */
export async function priceLines(db: Db, lines: readonly CartLineInput[], opts: { direct?: boolean } = {}): Promise<PricedLine[]> {
  if (!lines.length) throw new BusinessError("Your cart is empty.", "empty");
  if (lines.length > MAX_LINES) throw new BusinessError(`An order can have up to ${MAX_LINES} products.`, "too_many");
  for (const l of lines) {
    if (!/^[0-9a-f-]{36}$/.test(l.variantId) || !Number.isInteger(l.qty) || l.qty < 1 || l.qty > MAX_QTY) throw new BusinessError("Your cart has an item we couldn't read. Remove it and add it again.", "invalid");
    if (l.shop !== null && !/^[a-z0-9-]{3,40}$/.test(l.shop)) throw new BusinessError("Your cart has an item we couldn't read. Remove it and add it again.", "invalid");
  }
  const handles = [...new Set(lines.map((l) => l.shop).filter((h): h is string => !!h))];
  const shopRows = handles.length ? await db.select().from(shops).where(and(inArray(shops.handle, handles), eq(shops.status, "approved"))) : [];
  // A cart from before a shop was renamed carries its old link: find the shop through its earlier links.
  const missing = handles.filter((h) => !shopRows.some((s) => s.handle === h));
  const aliasRows = missing.length ? await db.select({ handle: shopHandleAliases.handle, shop: shops }).from(shopHandleAliases)
    .innerJoin(shops, eq(shops.id, shopHandleAliases.shopId)).where(and(inArray(shopHandleAliases.handle, missing), eq(shops.status, "approved"))) : [];
  const catalogues = new Map(await Promise.all([...shopRows.map((s) => [s.handle, s] as const), ...aliasRows.map((a) => [a.handle, a.shop] as const)]
    .map(async ([h, s]) => [h, { shop: s, entries: await shopCatalogue(db, s.id) }] as const)));
  const ownVariants = lines.filter((l) => opts.direct && l.shop === null).map((l) => l.variantId);
  const ownProducts = ownVariants.length ? await db.select({ productId: productVariants.productId }).from(productVariants).where(inArray(productVariants.id, ownVariants)) : [];
  const own = ownProducts.length ? await marketplaceCatalogue(db, { productIds: [...new Set(ownProducts.map((p) => p.productId))] }) : [];

  return lines.map((l) => {
    const none = { ...l, ok: false, problem: "unavailable" as const, priceCents: null, available: 0, shopId: null, listingId: null, product: null, variant: null };
    let product: Sellable | undefined, variant: SellableVariant | undefined, price: number | undefined, shopId: string | null = null, listingId: string | null = null;
    if (l.shop) {
      const c = catalogues.get(l.shop);
      const e = c?.entries.find((x) => x.product.variants.some((v) => v.id === l.variantId));
      if (!c || !e) return none;
      product = e.product; variant = e.product.variants.find((v) => v.id === l.variantId); price = e.prices.get(l.variantId);
      shopId = c.shop.id; listingId = e.listing.id;
    } else {
      product = own.find((p) => p.variants.some((v) => v.id === l.variantId));
      variant = product?.variants.find((v) => v.id === l.variantId);
      price = variant?.recommendedCents ?? undefined;
    }
    if (!product || !variant || price === undefined || variant.smartCents === null) return none;
    const problem = variant.stock <= 0 ? "out_of_stock" as const : variant.stock < l.qty ? "not_enough" as const
      : l.shownCents !== undefined && l.shownCents !== price ? "price_changed" as const : null;
    return { ...l, ok: problem === null, problem, priceCents: price, available: Math.max(0, variant.stock), shopId, listingId, product, variant };
  });
}

/** Thrown when the cart no longer matches what is for sale; carries the fresh prices so the shopper can review them. */
export class CartChanged extends BusinessError {
  constructor(readonly lines: PricedLine[]) { super("Some items in your cart have changed. Please check them and place the order again.", "cart_changed"); }
}

// ---------------------------------------------------------------- creating orders

type NewOrder = {
  shopId: string | null; channel: Channel; customer: CustomerInput; sender?: SenderInput; sellerNote?: string | null;
  lines: { product: Sellable; variant: SellableVariant; qty: number; priceCents: number; listingId: string | null }[];
  idempotencyKey: string; tokenHash: string; createdBy: string | null;
  delivery: { costCents: number; chargeCents: number };
  /** For orders sent by a partner store: kept in the order's history. */
  partner?: { connectionId: string; name: string; externalId: string };
  /** The reseller pays up front, so the courier collects nothing. */
  prepaid?: { method: "balance" | "bank_transfer"; slipKey?: string; slipType?: string; reference?: string | null };
};

async function insertOrder(tx: Tx, o: NewOrder, now: Date): Promise<Order> {
  let reference = newReference();
  for (let i = 0; i < 5; i++) {
    const [taken] = await tx.select({ id: orders.id }).from(orders).where(eq(orders.reference, reference));
    if (!taken) break;
    reference = newReference();
  }
  const orgs = [...new Set(o.lines.map((l) => l.product.organizationId))];
  const figures = orderFigures(o.lines.map((l) => ({ qty: l.qty, priceCents: l.priceCents, costCents: l.variant.costCents, smartCents: l.variant.smartCents! })), {
    seller: o.shopId !== null, parcels: orgs.length, deliveryCostCents: o.delivery.costCents,
    deliveryChargeCents: orderCharge(o.lines.map((l) => l.product.deliveryChargeCents), o.delivery.chargeCents),
  });
  const total = figures.salesCents + figures.deliveryChargeCents;
  const [order] = await tx.insert(orders).values({
    reference, shopId: o.shopId, channel: o.channel, status: "pending_confirmation", paymentMethod: o.prepaid?.method ?? "cod",
    paymentStatus: o.prepaid?.method === "balance" ? "paid" : "pending_payment",
    paymentSlipKey: o.prepaid?.slipKey ?? null, paymentSlipType: o.prepaid?.slipType ?? null, paymentReference: o.prepaid?.reference ?? null,
    ...o.customer, ...o.sender, sellerNote: o.sellerNote ?? null,
    itemsCents: figures.salesCents, deliveryChargeCents: figures.deliveryChargeCents, totalCents: total, codAmountCents: o.prepaid ? 0 : total,
    idempotencyKey: o.idempotencyKey, accessTokenHash: o.tokenHash, createdBy: o.createdBy, placedAt: now, updatedAt: now,
  }).returning();
  const groups = await tx.insert(fulfilmentGroups).values(orgs.map((org, i) => ({
    orderId: order.id, organizationId: org, number: i + 1,
    codAmountCents: o.prepaid ? 0 : o.lines.filter((l) => l.product.organizationId === org).reduce((s, l) => s + l.priceCents * l.qty, 0) + (i === 0 ? figures.deliveryChargeCents : 0),
  }))).returning();
  await tx.insert(orderItems).values(o.lines.map((l) => ({
    orderId: order.id, groupId: groups.find((g) => g.organizationId === l.product.organizationId)!.id,
    productId: l.product.id, variantId: l.variant.id, listingId: l.listingId,
    productName: l.product.name, optionLabel: l.variant.optionLabel, sku: l.variant.sku, qty: l.qty,
    unitPriceCents: l.priceCents, unitCostCents: l.variant.costCents, unitSmartCents: l.variant.smartCents!,
    pricingRuleId: null, // prices are set per variant by an admin; the column stays for orders placed under the old rules
  })));
  await tx.insert(orderFinancials).values({ orderId: order.id, ...figures });
  await tx.insert(orderEvents).values({ orderId: order.id, type: "placed", toStatus: "pending_confirmation", actorUserId: o.createdBy, metadata: { channel: o.channel, ...(o.partner && { partner: o.partner.name, connectionId: o.partner.connectionId, externalId: o.partner.externalId }) } });
  await alertsForOrder(tx, order, o.lines.map((l) => ({ productName: l.product.name, optionLabel: l.variant.optionLabel, qty: l.qty, priceCents: l.priceCents, retailCents: l.variant.recommendedCents })),
    figures.sellerGrossCents, figures.salesCents);
  return order;
}

/**
 * A shopper's checkout. One order per shop (and one for Gloma Online's own catalogue), created together.
 * Sending the same idempotency key again returns the orders already created instead of new ones.
 */
export async function placeCheckout(db: Db, input: { lines: CartLineInput[]; customer: CustomerInput; idempotencyKey: string; direct?: boolean; shownDeliveryCents?: number }, secret: Buffer, ctx: Ctx) {
  const delivery = await openSettings(db);
  const key = orderAccessKey(secret, input.idempotencyKey);
  const tokenHash = sha256(key);
  const already = async () => {
    const found = await db.select().from(orders).where(eq(orders.idempotencyKey, input.idempotencyKey));
    return found.length && found.every((o) => o.accessTokenHash === tokenHash) ? { key, references: found.map((o) => o.reference), orderIds: found.map((o) => o.id) } : null;
  };
  const prior = await already();
  if (prior) return prior;
  const priced = await priceLines(db, input.lines, { direct: input.direct });
  if (priced.some((l) => !l.ok)) throw new CartChanged(priced);
  const sources = [...new Set(priced.map((l) => l.shopId ?? "smarttime"))];
  // The delivery charge must be the one the customer saw.
  const charged = sources.reduce((s, src) => s + orderCharge(priced.filter((l) => (l.shopId ?? "smarttime") === src).map((l) => l.product!.deliveryChargeCents), delivery.chargeCents), 0);
  if (input.shownDeliveryCents !== undefined && input.shownDeliveryCents !== charged) throw new CartChanged(priced);
  const now = ctx.now ?? new Date();
  let created: Order[];
  try {
    created = await db.transaction(async (tx) => {
      const out: Order[] = [];
      for (const src of sources) {
        const lines = priced.filter((l) => (l.shopId ?? "smarttime") === src);
        out.push(await insertOrder(tx, {
          shopId: src === "smarttime" ? null : src, channel: src === "smarttime" ? "marketplace" : "shop", customer: input.customer,
          lines: lines.map((l) => ({ product: l.product!, variant: l.variant!, qty: l.qty, priceCents: l.priceCents!, listingId: l.listingId })),
          idempotencyKey: input.idempotencyKey, tokenHash, createdBy: null, delivery,
        }, now));
      }
      return out;
    });
  } catch (e) {
    const again = await already(); // the same checkout submitted twice at the same moment
    if (again) return again;
    throw e;
  }
  for (const o of created) {
    await orderToApprove(db, o);
    await audit(db, ctx, "order.placed", { targetType: "order", targetId: o.id, metadata: { reference: o.reference, channel: o.channel } });
    if (o.shopId) await notifyShop(db, o.shopId, `New order ${o.reference} to confirm`, `A customer placed order ${o.reference} (${formatLkr(o.totalCents)}, cash on delivery) in your shop.\nGloma Online checks and approves it, then it is packed and sent. Follow it in the Reseller hub: Orders.`, "order_new_seller");
  }
  return { key, references: created.map((o) => o.reference), orderIds: created.map((o) => o.id) };
}

/**
 * An order a reseller took on Facebook, WhatsApp, by phone or in person. Like every order it waits for Gloma Online to
 * approve it (Admin > Orders); if there isn't enough stock for it now, nothing is created.
 */
export async function createManualOrder(db: Db, actor: Actor, shopId: string, input: {
  channel: Channel; customer: CustomerInput; sender?: SenderInput; sellerNote: string | null; idempotencyKey: string; lines: { variantId: string; qty: number; priceCents: number }[];
  /** Who pays: the customer in cash at the door (default), or the reseller now from earnings or by bank transfer with a slip. */
  payment?: { method: "cod" } | { method: "balance" } | { method: "bank_transfer"; slip: Buffer; reference: string | null };
}, secret: Buffer, ctx: Ctx) {
  if (!canAccessShop(actor.grants, shopId, "seller.orders.manage")) throw new AccessDenied();
  const [shop] = await db.select().from(shops).where(eq(shops.id, shopId));
  if (!shop) throw new AccessDenied();
  if (shop.status !== "approved") throw new BusinessError("Your shop needs to be approved by Gloma Online before you can take orders.", "shop_not_approved");
  const [prior] = await db.select().from(orders).where(and(eq(orders.idempotencyKey, input.idempotencyKey), eq(orders.shopId, shopId)));
  if (prior) return prior;
  const delivery = await openSettings(db);
  if (!input.lines.length) throw new BusinessError("Add at least one product.", "empty", "lines");
  if (input.lines.length > MAX_LINES) throw new BusinessError(`An order can have up to ${MAX_LINES} products.`, "too_many", "lines");
  const entries = await shopCatalogue(db, shopId);
  const lines = input.lines.map((l) => {
    const e = entries.find((x) => x.product.variants.some((v) => v.id === l.variantId));
    const v = e?.product.variants.find((x) => x.id === l.variantId);
    if (!e || !v || v.smartCents === null) throw new BusinessError("One of the products is no longer available in your shop.", "unavailable", "lines");
    if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > MAX_QTY) throw new BusinessError(`Quantities are 1 to ${MAX_QTY}.`, "invalid", "lines");
    const c = checkSellingPrice(l.priceCents, v.smartCents, v.minPriceCents);
    if (!c.ok) throw new BusinessError(c.reason === "below_minimum" ? `The lowest price for ${e.product.name} is ${formatLkr(c.minimum!)}.` : "Check the selling prices.", "price", "lines");
    if (v.stock < l.qty) throw new BusinessError(`Not enough stock of ${e.product.name}${v.optionLabel ? ` (${v.optionLabel})` : ""}: ${Math.max(0, v.stock)} available.`, "out_of_stock", "lines");
    return { product: e.product, variant: v, qty: l.qty, priceCents: l.priceCents, listingId: e.listing.id };
  });
  const now = ctx.now ?? new Date();
  const pay = input.payment ?? { method: "cod" as const };
  // A bank slip is checked (PDF, JPG or PNG, up to 10 MB) and stored privately before the order is written.
  let prepaid: NewOrder["prepaid"];
  if (pay.method === "bank_transfer") {
    let kind;
    try { kind = sniffDocument(pay.slip); } catch (e) { if (e instanceof UploadError) throw new BusinessError(e.message, "invalid", "slip"); throw e; }
    const reference = pay.reference?.replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 60) || null;
    const slipKey = newKey("documents", kind.ext);
    await storage.put(slipKey, pay.slip);
    prepaid = { method: "bank_transfer", slipKey, slipType: kind.type, reference };
  } else if (pay.method === "balance") prepaid = { method: "balance" };
  const order = await db.transaction(async (tx) => {
    const o = await insertOrder(tx, {
      shopId, channel: input.channel, customer: input.customer, sender: input.sender, sellerNote: input.sellerNote, lines,
      idempotencyKey: input.idempotencyKey, tokenHash: sha256(orderAccessKey(secret, input.idempotencyKey)), createdBy: actor.userId, delivery, prepaid,
    }, now);
    if (pay.method === "balance") {
      // Locked so two orders paid at once can't spend the same money; balances are sums over the ledger.
      await tx.select({ id: shops.id }).from(shops).where(eq(shops.id, shopId)).for("no key update");
      const [b] = await tx.select({ n: sql<number>`coalesce(sum(${ledgerEntries.amountCents}), 0)::bigint` }).from(ledgerEntries)
        .where(and(eq(ledgerEntries.ownerType, "shop"), eq(ledgerEntries.ownerId, shopId), eq(ledgerEntries.bucket, "available")));
      if (Number(b?.n ?? 0) < o.totalCents) throw new BusinessError(`Your earnings balance is ${formatLkr(Number(b?.n ?? 0))}, less than this order's ${formatLkr(o.totalCents)}. Pay by bank transfer instead, or let the customer pay on delivery.`, "insufficient_balance", "payment");
      await tx.insert(ledgerEntries).values({ ownerType: "shop", ownerId: shopId, bucket: "available", kind: "order_payment", amountCents: -o.totalCents, orderId: o.id, note: `Paid for order ${o.reference}`, createdBy: actor.userId });
      await tx.insert(orderEvents).values({ orderId: o.id, type: "payment_status_changed", fromStatus: "pending_payment", toStatus: "paid", actorUserId: actor.userId, note: "Paid from the reseller's earnings." });
    }
    return o;
  }).catch(async (e) => { if (prepaid?.slipKey) await storage.remove(prepaid.slipKey).catch(() => {}); throw e; });
  await audit(db, ctx, "order.created_manual", { actor: actor.userId, targetType: "order", targetId: order.id, metadata: { reference: order.reference, channel: order.channel, payment: pay.method } });
  await orderToApprove(db, order);
  return order;
}

/** Thrown when a partner's own total isn't what Gloma Online's courier would collect. */
export class TotalMismatch extends BusinessError {
  constructor(readonly totalCents: number, readonly deliveryChargeCents: number) {
    super(`The total to collect is ${formatLkr(totalCents)}, including ${formatLkr(deliveryChargeCents)} for delivery.`, "total_mismatch", "expectedTotalCents");
  }
}

/**
 * An order sent by a partner store (OnlineXco) over the API, for the reseller shop its key is linked to. The partner sets
 * the selling price, never below the lowest allowed price; products don't need to be listed in the shop. Like every order
 * it waits for Gloma Online to approve it. The partner's own order number makes it safe to send again: the same number
 * returns the first order.
 */
export async function createPartnerOrder(db: Db, partner: { connectionId: string; name: string; shopId: string }, input: {
  externalId: string; customer: CustomerInput; note: string | null; expectedTotalCents?: number;
  lines: { sku?: string; variantId?: string; qty: number; unitPriceCents: number }[];
}, secret: Buffer, ctx: Ctx): Promise<{ order: Order; duplicate: boolean }> {
  const { shopId } = partner;
  // Keyed, not plain: partner order numbers are easy to guess, and this value unlocks the customer's order page.
  const key = "ext-" + createHmac("sha256", secret).update(`partner-order:${shopId}:${input.externalId}`).digest("hex").slice(0, 48);
  const prior = async () => (await db.select().from(orders).where(and(eq(orders.idempotencyKey, key), eq(orders.shopId, shopId))))[0];
  const first = await prior();
  if (first) return { order: first, duplicate: true };

  const [shop] = await db.select().from(shops).where(eq(shops.id, shopId));
  if (shop?.status !== "approved") throw new BusinessError("The shop linked to this key isn't approved to take orders.", "shop_not_approved");
  const delivery = await openSettings(db);
  if (!input.lines.length || input.lines.length > MAX_LINES) throw new BusinessError(`Send 1 to ${MAX_LINES} items.`, "invalid", "items");

  const ids = input.lines.flatMap((l) => l.variantId ?? []), skus = input.lines.flatMap((l) => l.sku?.toUpperCase() ?? []);
  const wanted = [...(ids.length ? [inArray(productVariants.id, ids)] : []), ...(skus.length ? [inArray(sql`upper(${productVariants.sku})`, skus)] : [])];
  const found = wanted.length ? await db.select({ productId: productVariants.productId }).from(productVariants).where(or(...wanted)) : [];
  const sellable = (await loadSellable(db, { productIds: [...new Set(found.map((f) => f.productId))] })).flatMap((product) => product.variants.map((variant) => ({ product, variant })));
  const listings = await db.select({ id: shopListings.id, productId: shopListings.productId }).from(shopListings).where(and(eq(shopListings.shopId, shopId), isNull(shopListings.removedAt)));

  const seen = new Set<string>();
  const lines = input.lines.map((l, i) => {
    const at = `items[${i}]`, label = l.sku ?? l.variantId ?? "";
    const hits = sellable.filter(({ variant: v }) => (l.variantId ? v.id === l.variantId : v.sku.toUpperCase() === l.sku?.toUpperCase()));
    if (hits.length > 1) throw new BusinessError(`More than one supplier uses the SKU ${label}. Send variantId instead.`, "ambiguous_sku", at);
    const hit = hits[0];
    if (!hit || hit.variant.smartCents === null) throw new BusinessError(`${label} is not available.`, "unavailable", at);
    const { product, variant } = hit;
    if (seen.has(variant.id)) throw new BusinessError(`${label} is in the order twice. Send it once with the full quantity.`, "invalid", at);
    seen.add(variant.id);
    if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > MAX_QTY) throw new BusinessError(`Quantities are 1 to ${MAX_QTY}.`, "invalid", at);
    const c = checkSellingPrice(l.unitPriceCents, hit.variant.smartCents, variant.minPriceCents);
    if (!c.ok) throw new BusinessError(c.reason === "below_minimum" ? `The lowest price for ${label} is ${formatLkr(c.minimum!)}.` : `Check the price of ${label}.`, "price", at);
    if (variant.stock < l.qty) throw new BusinessError(`Not enough stock of ${label}: ${Math.max(0, variant.stock)} available.`, "out_of_stock", at);
    return { product, variant, qty: l.qty, priceCents: l.unitPriceCents, listingId: listings.find((x) => x.productId === product.id)?.id ?? null };
  });

  const now = ctx.now ?? new Date();
  let order: Order;
  try {
    order = await db.transaction(async (tx) => {
      const o = await insertOrder(tx, {
        shopId, channel: "shop", customer: input.customer, sellerNote: [`${partner.name} order ${input.externalId}`, input.note].filter(Boolean).join("\n"), lines,
        idempotencyKey: key, tokenHash: sha256(orderAccessKey(secret, key)), createdBy: null, delivery,
        partner: { connectionId: partner.connectionId, name: partner.name, externalId: input.externalId },
      }, now);
      if (input.expectedTotalCents !== undefined && input.expectedTotalCents !== o.totalCents) throw new TotalMismatch(o.totalCents, o.deliveryChargeCents); // nothing is kept
      return o;
    });
  } catch (e) {
    const again = await prior(); // the same order sent twice at the same moment
    if (again) return { order: again, duplicate: true };
    throw e;
  }
  await audit(db, ctx, "order.placed", { targetType: "order", targetId: order.id, metadata: { reference: order.reference, channel: order.channel, connectionId: partner.connectionId, externalId: input.externalId } });
  await orderToApprove(db, order);
  await notifyShop(db, shopId, `New order ${order.reference} from ${partner.name}`, `${partner.name} sent order ${order.reference} (${formatLkr(order.totalCents)}, cash on delivery) for your shop.\nGloma Online checks and approves it, then it is packed and sent.`, "order_new_seller");
  return { order, duplicate: false };
}

// ---------------------------------------------------------------- stock

class StockProblem extends Error {
  constructor(message: string, readonly code: "out_of_stock" | "unavailable") { super(message); }
}

export type Source = "supplier" | "smarttime";

/**
 * Reserves every line of the order, all or nothing. Each parcel takes its stock from where Gloma Online chose when
 * approving: the supplier's warehouses (most free stock first) or Gloma Online's own warehouse.
 */
async function reserve(tx: Tx, orderId: string, now: Date, sources: Readonly<Record<string, Source>> = {}) {
  const sourceOf = (groupId: string): Source => sources[groupId] === "smarttime" ? "smarttime" : "supplier";
  const items = await tx.select({ i: orderItems, active: productVariants.active, productStatus: products.status, orgStatus: organizations.status, org: productVariants.organizationId, dispatchDays: products.dispatchDays })
    .from(orderItems)
    .innerJoin(productVariants, eq(productVariants.id, orderItems.variantId))
    .innerJoin(products, eq(products.id, orderItems.productId))
    .innerJoin(organizations, eq(organizations.id, productVariants.organizationId))
    .where(eq(orderItems.orderId, orderId));
  for (const { i, active, productStatus, orgStatus, org } of items) {
    if (!active || productStatus !== "approved" || orgStatus !== "approved") throw new StockProblem(`${i.productName} is no longer available.`, "unavailable");
    const fromSmarttime = sourceOf(i.groupId) === "smarttime";
    const places = await tx.select({ warehouseId: inventoryBalances.warehouseId, free: sql<number>`${inventoryBalances.onHand} - ${inventoryBalances.reserved}` })
      .from(inventoryBalances).innerJoin(warehouses, eq(warehouses.id, inventoryBalances.warehouseId))
      .where(and(eq(inventoryBalances.variantId, i.variantId), eq(warehouses.active, true),
        fromSmarttime ? and(isNull(warehouses.organizationId), eq(warehouses.code, SMARTTIME_WAREHOUSE)) : eq(warehouses.organizationId, org)))
      .orderBy(desc(sql`${inventoryBalances.onHand} - ${inventoryBalances.reserved}`));
    let left = i.qty;
    for (const p of places) {
      const take = Math.min(left, Number(p.free));
      if (take <= 0) break;
      const [ok] = await tx.update(inventoryBalances).set({ reserved: sql`${inventoryBalances.reserved} + ${take}`, updatedAt: now })
        .where(and(eq(inventoryBalances.variantId, i.variantId), eq(inventoryBalances.warehouseId, p.warehouseId), sql`${inventoryBalances.onHand} - ${inventoryBalances.reserved} >= ${take}`))
        .returning({ reserved: inventoryBalances.reserved });
      if (!ok) break; // taken by another order a moment ago
      await tx.insert(stockReservations).values({ orderItemId: i.id, variantId: i.variantId, warehouseId: p.warehouseId, qty: take, createdAt: now });
      left -= take;
      if (!left) break;
    }
    if (left > 0) throw new StockProblem(`Not enough stock of ${i.productName}${i.optionLabel ? ` (${i.optionLabel})` : ""} ${fromSmarttime ? "in Gloma Online's warehouse" : "at the supplier"}: ${i.qty - left} of ${i.qty} available.`, "out_of_stock");
  }
  // Dispatch target per parcel: the slowest product's dispatch days, only when every product in it has one.
  const groups = await tx.select().from(fulfilmentGroups).where(eq(fulfilmentGroups.orderId, orderId));
  for (const g of groups) {
    const days = items.filter((x) => x.i.groupId === g.id).map((x) => x.dispatchDays);
    const dueBy = days.length && days.every((d) => d !== null) ? new Date(now.getTime() + Math.max(...(days as number[])) * 86_400_000) : null;
    await tx.update(fulfilmentGroups).set({ status: "stock_reserved", source: sourceOf(g.id), reservedAt: now, dueBy, updatedAt: now }).where(eq(fulfilmentGroups.id, g.id));
  }
}

/** Gives back every active reservation of the order. */
async function release(tx: Tx, orderId: string, now: Date) {
  const rs = await tx.select({ r: stockReservations }).from(stockReservations).innerJoin(orderItems, eq(orderItems.id, stockReservations.orderItemId))
    .where(and(eq(orderItems.orderId, orderId), eq(stockReservations.status, "active")));
  for (const { r } of rs) {
    const [ok] = await tx.update(inventoryBalances).set({ reserved: sql`${inventoryBalances.reserved} - ${r.qty}`, updatedAt: now })
      .where(and(eq(inventoryBalances.variantId, r.variantId), eq(inventoryBalances.warehouseId, r.warehouseId), sql`${inventoryBalances.reserved} >= ${r.qty}`))
      .returning({ reserved: inventoryBalances.reserved });
    if (!ok) throw new Error(`Reserved stock is out of step for reservation ${r.id}`);
    await tx.update(stockReservations).set({ status: "released", closedAt: now }).where(eq(stockReservations.id, r.id));
  }
}

/** Takes a dispatched parcel's units off the shelf: on hand and reserved both go down, once, with a stock movement. */
async function consume(tx: Tx, groupId: string, reference: string, actorUserId: string, now: Date) {
  const rs = await tx.select({ r: stockReservations }).from(stockReservations).innerJoin(orderItems, eq(orderItems.id, stockReservations.orderItemId))
    .where(and(eq(orderItems.groupId, groupId), eq(stockReservations.status, "active")));
  for (const { r } of rs) {
    const [row] = await tx.update(inventoryBalances)
      .set({ onHand: sql`${inventoryBalances.onHand} - ${r.qty}`, reserved: sql`${inventoryBalances.reserved} - ${r.qty}`, updatedAt: now })
      .where(and(eq(inventoryBalances.variantId, r.variantId), eq(inventoryBalances.warehouseId, r.warehouseId), sql`${inventoryBalances.reserved} >= ${r.qty}`))
      .returning({ onHand: inventoryBalances.onHand });
    if (!row) throw new Error(`Reserved stock is out of step for reservation ${r.id}`);
    await tx.insert(stockMovements).values({ variantId: r.variantId, warehouseId: r.warehouseId, delta: -r.qty, balanceAfter: row.onHand, reason: "dispatch", note: `Order ${reference}`, actorUserId, createdAt: now });
    await tx.update(stockReservations).set({ status: "consumed", closedAt: now }).where(eq(stockReservations.id, r.id));
  }
}

async function confirmed(tx: Tx, o: Order, actorUserId: string, now: Date) {
  const [u] = await tx.update(orders).set({ status: "stock_reserved", heldFrom: null, confirmedAt: now, ...(o.paymentMethod === "cod" ? { paymentStatus: "cod_awaiting_collection" as const } : {}), updatedAt: now })
    .where(eq(orders.id, o.id)).returning();
  await tx.insert(orderEvents).values([
    { orderId: o.id, type: "confirmed", fromStatus: o.status, toStatus: "confirmed", actorUserId },
    { orderId: o.id, type: "stock_reserved", fromStatus: "confirmed", toStatus: "stock_reserved", actorUserId },
  ]);
  return u;
}

// ---------------------------------------------------------------- access

type Mode = "read" | "manage";
/** Shop orders: that shop's seller, or Gloma Online staff. Gloma Online's own orders: staff only. */
function mayAct(actor: Actor, o: Pick<Order, "shopId">, mode: Mode) {
  const staff = staffCan(actor.grants, mode === "read" ? "orders.read_all" : "orders.support");
  return staff || (o.shopId !== null && canAccessShop(actor.grants, o.shopId, "seller.orders.manage"));
}

export async function locked(tx: Tx, orderId: string) {
  const [o] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update");
  if (!o) throw new BusinessError("Order not found.", "not_found");
  return o;
}

async function orderFor(db: Db, actor: Actor, orderId: string, mode: Mode) {
  if (!/^[0-9a-f-]{36}$/.test(orderId)) throw new AccessDenied();
  const [o] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (!o || !mayAct(actor, o, mode)) throw new AccessDenied();
  return o;
}

const supplierOf = async (db: Db | Tx, actor: Actor, orderId: string) => {
  const gs = await db.select({ org: fulfilmentGroups.organizationId }).from(fulfilmentGroups).where(eq(fulfilmentGroups.orderId, orderId));
  return gs.some((g) => canAccessOrg(actor.grants, g.org, "supplier.orders.fulfil"));
};

export const groupStatuses = async (tx: Tx, orderId: string) =>
  (await tx.select({ s: fulfilmentGroups.status }).from(fulfilmentGroups).where(eq(fulfilmentGroups.orderId, orderId))).map((g) => g.s as GroupStatus);

/**
 * Brings the order's status in line with its parcels (and, for cash on delivery, marks the cash as collected by the
 * courier once every parcel is delivered). Call inside the transaction that changed a parcel, with the order locked.
 */
export async function syncOrder(tx: Tx, o: Order, actorUserId: string | null, now: Date) {
  const next = aggregate(await groupStatuses(tx, o.id));
  if (next === o.status) return next;
  const paid = next === "delivered" && o.paymentMethod === "cod" && o.paymentStatus === "cod_awaiting_collection";
  await tx.update(orders).set({ status: next, updatedAt: now, ...(paid ? { paymentStatus: "cod_collected" as const } : {}) }).where(eq(orders.id, o.id));
  await tx.insert(orderEvents).values({ orderId: o.id, type: "status_changed", fromStatus: o.status, toStatus: next, actorUserId });
  if (paid) await tx.insert(orderEvents).values({ orderId: o.id, type: "payment_status_changed", fromStatus: o.paymentStatus, toStatus: "cod_collected", actorUserId, note: "Cash collected by the courier. Gloma Online reconciles it when the courier pays it over." });
  return next;
}

// ---------------------------------------------------------------- order actions (seller or staff)

/**
 * Gloma Online approves the order and reserves its stock. For each parcel staff choose who ships it: the supplier
 * (default) or Gloma Online from its own warehouse. With too little stock the order becomes "out of stock" and can be
 * approved again later (perhaps from the other place). Resellers can't approve orders.
 */
export async function confirmOrder(db: Db, actor: Actor, orderId: string, ctx: Ctx, sources: Readonly<Record<string, Source>> = {}) {
  const o = await orderFor(db, actor, orderId, "manage");
  if (!staffCan(actor.grants, "orders.support")) throw new BusinessError("Gloma Online approves orders. You'll see it move on here once it's approved.", "staff_only");
  const now = ctx.now ?? new Date();
  try {
    await db.transaction(async (tx) => {
      const cur = await locked(tx, o.id);
      if (!canOrder("confirm", cur.status as OrderStatus)) throw new BusinessError(cur.status === "cancelled" ? "This order was cancelled." : "This order is already confirmed.", "stale");
      if (cur.paymentMethod === "bank_transfer" && cur.paymentStatus !== "paid") throw new BusinessError("Check the reseller's bank slip first: accept the payment, then approve the order.", "payment_unchecked");
      await reserve(tx, cur.id, now, sources);
      await confirmed(tx, cur, actor.userId, now);
    });
  } catch (e) {
    if (!(e instanceof StockProblem)) throw e;
    await db.transaction(async (tx) => {
      const cur = await locked(tx, o.id);
      if (!canOrder("confirm", cur.status as OrderStatus)) return;
      await tx.update(orders).set({ status: "out_of_stock", updatedAt: now }).where(eq(orders.id, cur.id));
      await tx.insert(orderEvents).values({ orderId: cur.id, type: "out_of_stock", fromStatus: cur.status, toStatus: "out_of_stock", actorUserId: actor.userId, note: e.message });
    });
    await audit(db, ctx, "order.out_of_stock", { actor: actor.userId, targetType: "order", targetId: o.id });
    throw new BusinessError(`${e.message} The order is marked out of stock: confirm it again when stock arrives, or cancel it.`, "out_of_stock");
  }
  await audit(db, ctx, "order.confirmed", { actor: actor.userId, targetType: "order", targetId: o.id, metadata: { sources } });
  await notifySuppliers(db, o.id);
  if (o.shopId) await notifyShop(db, o.shopId, `Order ${o.reference} is approved`, `Gloma Online approved order ${o.reference}. It is being packed for the courier.\n\nOpen it here:\n${appUrl()}/seller/orders/${o.id}`, "order_approved_seller");
  await orderConfirmedMail(db, o.id);
}

/** Cancels an order that hasn't left any warehouse, and gives its reserved stock back. */
export async function cancelOrder(db: Db, actor: Actor, orderId: string, reason: string, ctx: Ctx) {
  const o = await orderFor(db, actor, orderId, "manage");
  const why = reason.trim();
  if (why.length < 3) throw new BusinessError("Say why the order is cancelled.", "reason_required", "reason");
  const now = ctx.now ?? new Date();
  await db.transaction(async (tx) => {
    const cur = await locked(tx, o.id);
    if (!canOrder("cancel", cur.status as OrderStatus) || anyDispatched(await groupStatuses(tx, cur.id))) {
      throw new BusinessError(cur.status === "cancelled" ? "This order is already cancelled." : "This order has been dispatched, so it can't be cancelled. Returns come in a later phase.", "stale");
    }
    await release(tx, cur.id, now);
    await tx.update(fulfilmentGroups).set({ status: "cancelled", cancelledAt: now, updatedAt: now }).where(eq(fulfilmentGroups.orderId, cur.id));
    await tx.update(orders).set({ status: "cancelled", heldFrom: null, cancelReason: why.slice(0, 300), cancelledAt: now, updatedAt: now }).where(eq(orders.id, cur.id));
    await tx.insert(orderEvents).values({ orderId: cur.id, type: "cancelled", fromStatus: cur.status, toStatus: "cancelled", actorUserId: actor.userId, note: why.slice(0, 300) });
    await refundPrepaid(tx, cur, actor.userId, now);
  });
  await audit(db, ctx, "order.cancelled", { actor: actor.userId, targetType: "order", targetId: o.id, metadata: { reason: why.slice(0, 300) } });
}

/** A cancelled order the reseller already paid for: the money goes back to their earnings balance, once. */
async function refundPrepaid(tx: Tx, o: Order, actorUserId: string, now: Date) {
  if (o.paymentMethod === "cod" || o.paymentStatus !== "paid" || !o.shopId) return;
  await tx.select({ id: shops.id }).from(shops).where(eq(shops.id, o.shopId)).for("no key update");
  await tx.insert(ledgerEntries).values({ ownerType: "shop", ownerId: o.shopId, bucket: "available", kind: "order_refund", amountCents: o.totalCents, orderId: o.id, note: `Refund for cancelled order ${o.reference}`, createdBy: actorUserId });
  await tx.update(orders).set({ paymentStatus: "refunded", updatedAt: now }).where(eq(orders.id, o.id));
  await tx.insert(orderEvents).values({ orderId: o.id, type: "payment_status_changed", fromStatus: "paid", toStatus: "refunded", actorUserId, note: "Refunded to the reseller's earnings balance." });
}

/**
 * Gloma Online checks a reseller's bank slip. Accepting marks the order paid so it can be approved; turning it down
 * cancels the order (nothing was reserved yet) and tells the reseller why.
 */
export async function checkPayment(db: Db, actor: Actor, orderId: string, decision: "accept" | "reject", note: string, ctx: Ctx) {
  need(actor, "orders.support");
  if (!/^[0-9a-f-]{36}$/.test(orderId)) throw new BusinessError("Order not found.", "not_found");
  const why = note.replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, 300);
  if (decision === "reject" && why.length < 3) throw new BusinessError("Say why the payment couldn't be accepted.", "reason_required", "reason");
  const now = ctx.now ?? new Date();
  const o = await db.transaction(async (tx) => {
    const cur = await locked(tx, orderId);
    if (cur.paymentMethod !== "bank_transfer" || cur.paymentStatus !== "pending_payment" || cur.status === "cancelled") throw new BusinessError("This payment has already been checked.", "stale");
    if (decision === "accept") {
      await tx.update(orders).set({ paymentStatus: "paid", paymentCheckedBy: actor.userId, paymentCheckedAt: now, updatedAt: now }).where(eq(orders.id, cur.id));
      await tx.insert(orderEvents).values({ orderId: cur.id, type: "payment_status_changed", fromStatus: "pending_payment", toStatus: "paid", actorUserId: actor.userId, note: why || "Bank transfer received." });
    } else {
      await tx.update(fulfilmentGroups).set({ status: "cancelled", cancelledAt: now, updatedAt: now }).where(eq(fulfilmentGroups.orderId, cur.id));
      await tx.update(orders).set({ status: "cancelled", heldFrom: null, paymentStatus: "failed", paymentCheckedBy: actor.userId, paymentCheckedAt: now, cancelReason: `Payment not received: ${why}`.slice(0, 300), cancelledAt: now, updatedAt: now }).where(eq(orders.id, cur.id));
      await tx.insert(orderEvents).values([
        { orderId: cur.id, type: "payment_status_changed", fromStatus: "pending_payment", toStatus: "failed", actorUserId: actor.userId, note: why },
        { orderId: cur.id, type: "cancelled", fromStatus: cur.status, toStatus: "cancelled", actorUserId: actor.userId, note: `Payment not received: ${why}` },
      ]);
    }
    return cur;
  });
  await audit(db, ctx, decision === "accept" ? "order.payment_accepted" : "order.payment_rejected", { actor: actor.userId, targetType: "order", targetId: o.id, metadata: { reference: o.reference } });
  if (o.shopId) await notifyShop(db, o.shopId, decision === "accept" ? `Payment received for ${o.reference}` : `Payment not accepted for ${o.reference}`,
    decision === "accept" ? `Gloma Online received your bank transfer for order ${o.reference}. The order is next in line for approval.` : `Gloma Online couldn't match your bank transfer for order ${o.reference}, so the order was cancelled. Reason: ${why}`,
    decision === "accept" ? "order_payment_accepted" : "order_payment_rejected");
}

/** The bank slip file, for staff or the shop that placed the order. */
export async function paymentSlip(db: Db, actor: Actor, orderId: string) {
  if (!/^[0-9a-f-]{36}$/.test(orderId)) return null;
  const [o] = await db.select({ id: orders.id, shopId: orders.shopId, key: orders.paymentSlipKey, type: orders.paymentSlipType, reference: orders.reference }).from(orders).where(eq(orders.id, orderId));
  if (!o?.key) return null;
  if (!staffCan(actor.grants, "orders.support") && !(o.shopId && canAccessShop(actor.grants, o.shopId, "seller.orders.manage"))) throw new AccessDenied();
  return o;
}

/** Pauses an order. The seller, staff, or a supplier with a parcel in it ("report a problem") may do this. */
export async function holdOrder(db: Db, actor: Actor, orderId: string, reason: string, ctx: Ctx) {
  if (!/^[0-9a-f-]{36}$/.test(orderId)) throw new AccessDenied();
  const [o] = await db.select().from(orders).where(eq(orders.id, orderId));
  const bySupplier = !!o && !mayAct(actor, o, "manage") && (await supplierOf(db, actor, orderId));
  if (!o || (!bySupplier && !mayAct(actor, o, "manage"))) throw new AccessDenied();
  const why = reason.trim();
  if (why.length < 3) throw new BusinessError("Say what the problem is.", "reason_required", "reason");
  const now = ctx.now ?? new Date();
  await db.transaction(async (tx) => {
    const cur = await locked(tx, o.id);
    if (!canOrder("hold", cur.status as OrderStatus)) throw new BusinessError(cur.status === "on_hold" ? "This order is already on hold." : "This order can't be put on hold now.", "stale");
    await tx.update(orders).set({ status: "on_hold", heldFrom: cur.status, holdReason: why.slice(0, 300), updatedAt: now }).where(eq(orders.id, cur.id));
    await tx.insert(orderEvents).values({ orderId: cur.id, type: "held", fromStatus: cur.status, toStatus: "on_hold", actorUserId: actor.userId, note: why.slice(0, 300), metadata: { bySupplier } });
  });
  await audit(db, ctx, "order.held", { actor: actor.userId, targetType: "order", targetId: o.id, metadata: { bySupplier } });
  if (bySupplier && o.shopId) await notifyShop(db, o.shopId, `Problem with order ${o.reference}`, `The supplier put order ${o.reference} on hold: ${why.slice(0, 300)}\nOpen it in the Reseller hub to resume or cancel it.`, "order_held_seller");
}

export async function resumeOrder(db: Db, actor: Actor, orderId: string, ctx: Ctx) {
  const o = await orderFor(db, actor, orderId, "manage");
  const now = ctx.now ?? new Date();
  await db.transaction(async (tx) => {
    const cur = await locked(tx, o.id);
    if (cur.status !== "on_hold" || !cur.heldFrom) throw new BusinessError("This order isn't on hold.", "stale");
    const back = ["pending_confirmation", "out_of_stock"].includes(cur.heldFrom) ? (cur.heldFrom as OrderStatus) : aggregate(await groupStatuses(tx, cur.id));
    await tx.update(orders).set({ status: back, heldFrom: null, holdReason: null, updatedAt: now }).where(eq(orders.id, cur.id));
    await tx.insert(orderEvents).values({ orderId: cur.id, type: "resumed", fromStatus: "on_hold", toStatus: back, actorUserId: actor.userId });
  });
  await audit(db, ctx, "order.resumed", { actor: actor.userId, targetType: "order", targetId: o.id });
}

// ---------------------------------------------------------------- supplier steps

const STAMP: Record<GroupAction, "pickingAt" | "packedAt" | "readyAt" | "dispatchedAt"> = { start_picking: "pickingAt", pack: "packedAt", ready: "readyAt", dispatch: "dispatchedAt" };

/**
 * Moves one parcel one step: start picking → packed → ready for dispatch → dispatched. Dispatch means "handed to the
 * courier": it needs a courier booking (see logistics/service bookShipment), marks that shipment dispatched and takes
 * the stock off, all in the same transaction.
 */
export async function advanceGroup(db: Db, actor: Actor, groupId: string, action: GroupAction, ctx: Ctx) {
  if (!/^[0-9a-f-]{36}$/.test(groupId) || !GROUP_STEP[action]) throw new AccessDenied();
  const [g] = await db.select().from(fulfilmentGroups).where(eq(fulfilmentGroups.id, groupId));
  if (!g) throw new AccessDenied();
  // Parcels from Gloma Online's warehouse are packed by Gloma Online staff; the others by their supplier.
  if (g.source === "smarttime") { if (!staffCan(actor.grants, "orders.support")) throw new AccessDenied(); }
  else needOrg(actor, g.organizationId, "supplier.orders.fulfil");
  const step = GROUP_STEP[action];
  const now = ctx.now ?? new Date();
  const ref = await db.transaction(async (tx) => {
    const o = await locked(tx, g.orderId);
    if (o.status === "on_hold") throw new BusinessError(`This order is on hold: ${o.holdReason ?? "ask the reseller"}.`, "on_hold");
    if (o.status === "cancelled") throw new BusinessError("This order was cancelled. Put the items back on the shelf.", "cancelled");
    const [moved] = await tx.update(fulfilmentGroups).set({ status: step.to, [STAMP[action]]: now, updatedAt: now })
      .where(and(eq(fulfilmentGroups.id, g.id), eq(fulfilmentGroups.status, step.from))).returning();
    if (!moved) throw new BusinessError("This parcel has already moved on. Refresh the page.", "stale");
    let sent: { courier: string; tracking: string } | null = null;
    if (action === "dispatch") {
      const [sh] = await tx.select({ s: shipments, courier: courierProviders.name }).from(shipments).innerJoin(courierProviders, eq(courierProviders.id, shipments.providerId))
        .where(and(eq(shipments.groupId, g.id), eq(shipments.status, "booked"))).for("update");
      if (!sh) throw new BusinessError("Book a courier for this parcel first, and put the waybill on it.", "no_booking");
      await tx.update(shipments).set({ status: "dispatched", dispatchedAt: now, lastEventAt: now, updatedAt: now }).where(eq(shipments.id, sh.s.id));
      await tx.insert(courierEvents).values({ shipmentId: sh.s.id, status: "dispatched", occurredAt: now, source: "system", dedupeKey: "dispatched", applied: true, actorUserId: actor.userId });
      await consume(tx, g.id, o.reference, actor.userId, now);
      sent = { courier: sh.courier, tracking: sh.s.trackingNumber };
    }
    await tx.insert(orderEvents).values({ orderId: o.id, groupId: g.id, type: `parcel_${step.to}`, fromStatus: step.from, toStatus: step.to, actorUserId: actor.userId, metadata: { parcel: g.number, ...(sent ?? {}) } });
    await syncOrder(tx, o, actor.userId, now);
    return { ref: o.reference, shopId: o.shopId, order: o, sent };
  });
  await audit(db, ctx, `fulfilment.${action}`, { actor: actor.userId, targetType: "fulfilment_group", targetId: g.id, metadata: { reference: ref.ref } });
  if (ref.sent && ref.shopId) {
    await notifyShop(db, ref.shopId, `Order ${ref.ref} is on its way`, `Parcel ${g.number} of order ${ref.ref} was handed to ${ref.sent.courier}, waybill ${ref.sent.tracking}.
The customer's order page shows the tracking.`, "order_dispatched_seller");
  }
  if (ref.sent && ref.order.customerEmail) {
    const link = customerLink(ref.order);
    await queueEmail(db, {
      to: ref.order.customerEmail, template: "order_dispatched_customer", subject: `Your order ${ref.ref} is on its way`,
      body: `Hello ${ref.order.customerName},\n\nYour parcel is with the courier.\n\nCourier: ${ref.sent.courier}\nWaybill number: ${ref.sent.tracking}\nDelivery to: ${addressOf(ref.order)}${link ? `\n\nFollow it here:\n${link}` : ""}\n\nGloma Online`,
    });
  }
}

// ---------------------------------------------------------------- notifications (dev outbox until an email provider is configured)

/** The customer's order page. The key isn't stored, so it is worked out again and used only if it is the right one. */
function customerLink(o: Order) {
  const key = orderAccessKey(encryptionKey(), o.idempotencyKey);
  return sha256(key) === o.accessTokenHash ? `${appUrl()}/orders/${key}` : null;
}
const addressOf = (o: Order) => [o.address, o.city, o.postalCode, o.district].filter(Boolean).join(", ");

/** Tells Gloma Online's team that a new order is waiting for approval. */
async function orderToApprove(db: Db, o: Order) {
  const [items, shop] = await Promise.all([
    db.select({ name: orderItems.productName, option: orderItems.optionLabel, qty: orderItems.qty }).from(orderItems).where(eq(orderItems.orderId, o.id)),
    o.shopId ? db.select({ name: shops.name }).from(shops).where(eq(shops.id, o.shopId)).then((r) => r[0]?.name) : null,
  ]);
  await notifyStaff(db, {
    template: "order_new_staff", subject: `New order to approve: ${o.reference}`, path: `/admin/orders/${o.id}`,
    lines: [
      `Order ${o.reference} is waiting for your approval.`, shop && `Shop: ${shop}`, ...items.map((i) => `${i.qty} × ${i.name}${i.option ? ` (${i.option})` : ""}`),
      `Total: ${formatLkr(o.totalCents)} (delivery ${formatLkr(o.deliveryChargeCents)})`, `Customer: ${o.customerName}, ${o.city}`,
      o.paymentMethod === "bank_transfer" && "Paid by bank transfer: check the slip first.",
    ],
  });
}

/** Once an order is approved, the customer gets its delivery details, if they gave an email address. */
async function orderConfirmedMail(db: Db, orderId: string) {
  const [row] = await db.select({ o: orders, shop: shops.name }).from(orders).leftJoin(shops, eq(shops.id, orders.shopId)).where(eq(orders.id, orderId));
  if (!row?.o.customerEmail) return;
  const { o, shop } = row, link = customerLink(o), to = row.o.customerEmail;
  const items = await db.select({ name: orderItems.productName, option: orderItems.optionLabel, qty: orderItems.qty, price: orderItems.unitPriceCents }).from(orderItems).where(eq(orderItems.orderId, o.id));
  // An order the reseller paid for themselves: its prices are between them and Gloma Online.
  const paid = o.paymentMethod !== "cod";
  await queueEmail(db, {
    to, template: "order_confirmed_customer", subject: `Your order ${o.reference} is confirmed`,
    body: [
      `Hello ${o.customerName},`, "", `Your order${shop ? ` from ${shop}` : ""} is confirmed. We are packing it now.`, "",
      `Order number: ${o.reference}`, ...items.map((i) => `${i.qty} × ${i.name}${i.option ? ` (${i.option})` : ""}${paid ? "" : `: ${formatLkr(i.price * i.qty)}`}`), "",
      ...(paid ? ["Nothing to pay on delivery."] : [`Delivery charge: ${o.deliveryChargeCents ? formatLkr(o.deliveryChargeCents) : "Free"}`, `To pay the courier in cash: ${formatLkr(o.codAmountCents)}`]), "",
      `Delivery to: ${addressOf(o)}`, `Phone: ${o.customerPhone}`, ...(link ? ["", "Follow your order here:", link] : []), "", "Gloma Online",
    ].join("\n"),
  });
}

export async function notifyShop(db: Db, shopId: string, subject: string, body: string, template: string) {
  const [s] = await db.select({ email: users.email }).from(shops).innerJoin(users, eq(users.id, shops.ownerUserId)).where(eq(shops.id, shopId));
  if (s) await queueEmail(db, { to: s.email, subject, body, template });
}

async function notifySuppliers(db: Db, orderId: string) {
  const rows = await db.select({ email: users.email, ref: orders.reference, n: fulfilmentGroups.number }).from(fulfilmentGroups)
    .innerJoin(orders, eq(orders.id, fulfilmentGroups.orderId))
    .innerJoin(userRoles, and(eq(userRoles.organizationId, fulfilmentGroups.organizationId), eq(userRoles.role, "supplier_owner")))
    .innerJoin(users, eq(users.id, userRoles.userId))
    .where(and(eq(fulfilmentGroups.orderId, orderId), eq(fulfilmentGroups.status, "stock_reserved"), eq(fulfilmentGroups.source, "supplier")));
  for (const r of rows) {
    await queueEmail(db, { to: r.email, subject: `New order to pack: ${r.ref}`, body: `Order ${r.ref} (parcel ${r.n}) is confirmed and its stock is reserved.\nPick and pack it here:\n${appUrl()}/supplier/orders`, template: "order_new_supplier" });
  }
}

// ---------------------------------------------------------------- reading

export type OrderTab = "confirm" | "active" | "dispatched" | "problems" | "delivered" | "cancelled" | "all";
const TAB_STATUSES: Record<Exclude<OrderTab, "all">, OrderStatus[]> = {
  confirm: ["pending_confirmation", "out_of_stock"],
  active: ["stock_reserved", "processing", "packed", "ready_for_dispatch", "on_hold"],
  dispatched: ["dispatched", "in_transit", "out_for_delivery"],
  problems: ["delivery_failed", "returning"],
  delivered: ["delivered", "completed"],
  cancelled: ["cancelled"],
};

function orderSearch(q: string | undefined): SQL | undefined {
  const s = q?.trim().slice(0, 60);
  if (!s) return undefined;
  const like = `%${s.replace(/[%_\\]/g, (c) => "\\" + c)}%`;
  return or(ilike(orders.reference, like), ilike(orders.customerName, like), ilike(orders.customerPhone, `%${s.replace(/\D/g, "") || s}%`));
}

async function listOrders(db: Db, where: SQL[], tab: OrderTab, limit: number) {
  if (tab !== "all") where.push(inArray(orders.status, TAB_STATUSES[tab]));
  const rows = await db.select({ o: orders, f: orderFinancials, shopName: shops.name, shopHandle: shops.handle }).from(orders)
    .innerJoin(orderFinancials, eq(orderFinancials.orderId, orders.id)).leftJoin(shops, eq(shops.id, orders.shopId))
    .where(and(...where)).orderBy(desc(orders.placedAt)).limit(limit);
  const items = rows.length ? await db.select({ orderId: orderItems.orderId, name: orderItems.productName, qty: orderItems.qty })
    .from(orderItems).where(inArray(orderItems.orderId, rows.map((r) => r.o.id))).orderBy(asc(orderItems.createdAt)) : [];
  return rows.map((r) => ({ ...r, items: items.filter((i) => i.orderId === r.o.id) }));
}

async function tabCounts(db: Db, where: SQL[]) {
  const rows = await db.select({ status: orders.status, n: sql<number>`count(*)::int` }).from(orders).where(and(...where)).groupBy(orders.status);
  const sum = (ss: OrderStatus[]) => rows.filter((r) => ss.includes(r.status as OrderStatus)).reduce((s, r) => s + r.n, 0);
  return {
    confirm: sum(TAB_STATUSES.confirm), active: sum(TAB_STATUSES.active), dispatched: sum(TAB_STATUSES.dispatched), problems: sum(TAB_STATUSES.problems),
    delivered: sum(TAB_STATUSES.delivered), cancelled: sum(TAB_STATUSES.cancelled), all: rows.reduce((s, r) => s + r.n, 0),
  };
}

export async function sellerOrders(db: Db, actor: Actor, shopId: string, f: { tab?: OrderTab; q?: string } = {}) {
  if (!canAccessShop(actor.grants, shopId, "seller.orders.manage")) throw new AccessDenied();
  const base = [eq(orders.shopId, shopId)];
  const s = orderSearch(f.q);
  const [list, counts] = await Promise.all([listOrders(db, s ? [...base, s] : [...base], f.tab ?? "all", 200), tabCounts(db, base)]);
  return { list, counts };
}

export async function adminOrders(db: Db, actor: Actor, f: { tab?: OrderTab; q?: string; channel?: string } = {}) {
  need(actor, "orders.read_all");
  const base: SQL[] = [];
  if (f.channel === "marketplace") base.push(sql`${orders.shopId} IS NULL`);
  if (f.channel === "sellers") base.push(sql`${orders.shopId} IS NOT NULL`);
  const s = orderSearch(f.q);
  const [list, counts] = await Promise.all([listOrders(db, s ? [...base, s] : [...base], f.tab ?? "all", 300), tabCounts(db, base)]);
  return { list, counts };
}

async function loadOrder(db: Db, o: Order) {
  const [items, groups, f, events, shop, reservations, shipped] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, o.id)).orderBy(asc(orderItems.createdAt)),
    db.select({ g: fulfilmentGroups, supplier: organizations.name }).from(fulfilmentGroups).innerJoin(organizations, eq(organizations.id, fulfilmentGroups.organizationId))
      .where(eq(fulfilmentGroups.orderId, o.id)).orderBy(asc(fulfilmentGroups.number)),
    db.select().from(orderFinancials).where(eq(orderFinancials.orderId, o.id)).then((r) => r[0]),
    db.select({ e: orderEvents, actor: users.fullName }).from(orderEvents).leftJoin(users, eq(users.id, orderEvents.actorUserId)).where(eq(orderEvents.orderId, o.id)).orderBy(asc(orderEvents.id)),
    o.shopId ? db.select().from(shops).where(eq(shops.id, o.shopId)).then((r) => r[0] ?? null) : Promise.resolve(null),
    db.select({ r: stockReservations, warehouse: warehouses.code }).from(stockReservations).innerJoin(orderItems, eq(orderItems.id, stockReservations.orderItemId))
      .innerJoin(warehouses, eq(warehouses.id, stockReservations.warehouseId)).where(eq(orderItems.orderId, o.id)),
    orderShipments(db, o.id),
  ]);
  return { order: o, items, groups, financials: f, events, shop, reservations, shipments: shipped };
}
export type OrderDetail = Awaited<ReturnType<typeof loadOrder>>;

/** The seller's view: their price, Smart Price and earnings; never the supplier price or Gloma Online's margin. */
export async function sellerOrder(db: Db, actor: Actor, orderId: string) {
  const o = await orderFor(db, actor, orderId, "read");
  if (!o.shopId || !canAccessShop(actor.grants, o.shopId, "seller.orders.manage")) throw new AccessDenied();
  const d = await loadOrder(db, o);
  return {
    order: d.order, shop: d.shop, groups: d.groups.map((x) => ({ number: x.g.number, status: x.g.status, dispatchedAt: x.g.dispatchedAt, dueBy: x.g.dueBy, shipment: d.shipments.find((s) => s.groupId === x.g.id) ?? null })),
    events: d.events,
    items: d.items.map((i) => ({ id: i.id, name: i.productName, option: i.optionLabel, sku: i.sku, qty: i.qty, unitPriceCents: i.unitPriceCents, unitSmartCents: i.unitSmartCents })),
    money: {
      salesCents: d.financials.salesCents, smartCents: d.financials.supplierCostCents + d.financials.platformMarginCents,
      deliveryCostCents: d.financials.deliveryCostCents, deliveryChargeCents: d.financials.deliveryChargeCents,
      grossCents: d.financials.sellerGrossCents, estimatedCents: d.financials.sellerEstimatedCents,
    },
  };
}

/** Everything, including supplier prices and Gloma Online's margin: Gloma Online staff only. */
export async function adminOrder(db: Db, actor: Actor, orderId: string) {
  if (!staffCan(actor.grants, "orders.read_all")) throw new AccessDenied();
  return loadOrder(db, await orderFor(db, actor, orderId, "read"));
}

export type QueueTab = "to_pick" | "picking" | "packed" | "ready" | "dispatched";
const QUEUE: Record<QueueTab | "open", GroupStatus[]> = {
  open: ["stock_reserved", "processing", "packed", "ready_for_dispatch"], // everything still to be sent
  to_pick: ["stock_reserved"], picking: ["processing"], packed: ["packed"], ready: ["ready_for_dispatch"],
  dispatched: ["dispatched", "in_transit", "out_for_delivery", "delivered", "delivery_failed", "returning"],
};

/** A supplier's picking, packing and dispatch queues. Only their own parcels; no seller prices or earnings. */
export async function supplierQueue(db: Db, actor: Actor, organizationId: string, tab: QueueTab | "open" = "to_pick") {
  needOrg(actor, organizationId, "supplier.orders.fulfil");
  return queue(db, and(eq(fulfilmentGroups.organizationId, organizationId), eq(fulfilmentGroups.source, "supplier"))!, tab);
}

/** Gloma Online's own packing queue: parcels approved to ship from Gloma Online's warehouse. Staff only. */
export async function smarttimeQueue(db: Db, actor: Actor, tab: QueueTab = "to_pick") {
  if (!staffCan(actor.grants, "orders.support")) throw new AccessDenied();
  return queue(db, and(eq(fulfilmentGroups.source, "smarttime"), sql`${fulfilmentGroups.status} <> 'pending'`)!, tab);
}

async function queue(db: Db, scope: SQL, tab: QueueTab | "open") {
  const counts = await db.select({ status: fulfilmentGroups.status, n: sql<number>`count(*)::int` }).from(fulfilmentGroups)
    .where(scope).groupBy(fulfilmentGroups.status);
  const groups = await db.select({ g: fulfilmentGroups, ref: orders.reference, orderStatus: orders.status, holdReason: orders.holdReason, placedAt: orders.placedAt, city: orders.city, district: orders.district })
    .from(fulfilmentGroups).innerJoin(orders, eq(orders.id, fulfilmentGroups.orderId))
    .where(and(scope, inArray(fulfilmentGroups.status, QUEUE[tab])))
    .orderBy(tab === "dispatched" ? desc(fulfilmentGroups.dispatchedAt) : asc(sql`coalesce(${fulfilmentGroups.dueBy}, ${fulfilmentGroups.reservedAt})`))
    .limit(tab === "dispatched" ? 50 : 300);
  const ids = groups.map((x) => x.g.id);
  const [items, res, booked] = ids.length ? await Promise.all([
    db.select({ id: orderItems.id, groupId: orderItems.groupId, name: orderItems.productName, option: orderItems.optionLabel, sku: orderItems.sku, qty: orderItems.qty })
      .from(orderItems).where(inArray(orderItems.groupId, ids)).orderBy(asc(orderItems.sku)),
    db.select({ itemId: stockReservations.orderItemId, qty: stockReservations.qty, warehouse: warehouses.code }).from(stockReservations)
      .innerJoin(orderItems, eq(orderItems.id, stockReservations.orderItemId)).innerJoin(warehouses, eq(warehouses.id, stockReservations.warehouseId))
      .where(inArray(orderItems.groupId, ids)),
    db.select({ groupId: shipments.groupId, status: shipments.status, tracking: shipments.trackingNumber, courier: courierProviders.name }).from(shipments)
      .innerJoin(courierProviders, eq(courierProviders.id, shipments.providerId)).where(and(inArray(shipments.groupId, ids), sql`${shipments.status} <> 'cancelled'`)),
  ]) : [[], [], []];
  const n = (t: QueueTab) => counts.filter((c) => QUEUE[t].includes(c.status as GroupStatus)).reduce((a, c) => a + c.n, 0);
  return {
    counts: { to_pick: n("to_pick"), picking: n("picking"), packed: n("packed"), ready: n("ready"), dispatched: n("dispatched") },
    groups: groups.map((x) => ({ ...x, shipment: booked.find((b) => b.groupId === x.g.id) ?? null, items: items.filter((i) => i.groupId === x.g.id).map((i) => ({ ...i, from: res.filter((r) => r.itemId === i.id) })) })),
  };
}

/** One parcel for its supplier: what to pack and where to send it (the packing slip). */
export async function supplierGroup(db: Db, actor: Actor, groupId: string) {
  if (!/^[0-9a-f-]{36}$/.test(groupId)) throw new AccessDenied();
  const [g] = await db.select().from(fulfilmentGroups).where(eq(fulfilmentGroups.id, groupId));
  const allowed = g && (g.source === "smarttime" ? staffCan(actor.grants, "orders.support") : canAccessOrg(actor.grants, g.organizationId, "supplier.orders.fulfil"));
  if (!g || !allowed) throw new AccessDenied();
  const [o] = await db.select().from(orders).where(eq(orders.id, g.orderId));
  const [items, res, events, org, shop] = await Promise.all([
    db.select({ id: orderItems.id, name: orderItems.productName, option: orderItems.optionLabel, sku: orderItems.sku, qty: orderItems.qty }).from(orderItems).where(eq(orderItems.groupId, g.id)).orderBy(asc(orderItems.sku)),
    db.select({ itemId: stockReservations.orderItemId, qty: stockReservations.qty, status: stockReservations.status, warehouse: warehouses.code, warehouseName: warehouses.name }).from(stockReservations)
      .innerJoin(orderItems, eq(orderItems.id, stockReservations.orderItemId)).innerJoin(warehouses, eq(warehouses.id, stockReservations.warehouseId)).where(eq(orderItems.groupId, g.id)),
    db.select({ e: orderEvents, actor: users.fullName }).from(orderEvents).leftJoin(users, eq(users.id, orderEvents.actorUserId))
      .where(and(eq(orderEvents.orderId, o.id), or(eq(orderEvents.groupId, g.id), inArray(orderEvents.type, ["placed", "confirmed", "held", "resumed", "cancelled"])))).orderBy(asc(orderEvents.id)),
    db.select({ name: organizations.name }).from(organizations).where(eq(organizations.id, g.organizationId)).then((r) => r[0]),
    o.shopId ? db.select({ name: shops.name, phone: shops.contactPhone }).from(shops).where(eq(shops.id, o.shopId)).then((r) => r[0] ?? null) : Promise.resolve(null),
  ]);
  const parcels = await db.select({ n: sql<number>`count(*)::int` }).from(fulfilmentGroups).where(eq(fulfilmentGroups.orderId, o.id));
  const shipment = (await orderShipments(db, o.id)).find((s) => s.groupId === g.id) ?? null;
  return {
    group: g, supplier: org.name, parcels: parcels[0].n, events, shipment,
    order: {
      id: o.id, reference: o.reference, status: o.status as OrderStatus, holdReason: o.holdReason, placedAt: o.placedAt, paymentMethod: o.paymentMethod,
      customerName: o.customerName, customerPhone: o.customerPhone, customerPhone2: o.customerPhone2, address: o.address, city: o.city, district: o.district,
      postalCode: o.postalCode, deliveryInstructions: o.deliveryInstructions, senderName: o.senderName, senderPhone: o.senderPhone, senderAddress: o.senderAddress, seller: shop?.name ?? "Gloma Online",
    },
    items: items.map((i) => ({ ...i, from: res.filter((r) => r.itemId === i.id) })),
  };
}

/** The customer's view through their order-page key: what they ordered, the price they pay and where it is. No costs. */
export async function customerOrders(db: Db, key: string) {
  if (!/^[A-Za-z0-9_-]{32}$/.test(key)) return [];
  const os = await db.select({ o: orders, shopName: shops.name, shopHandle: shops.handle, shopPhone: shops.contactPhone, shopWhatsapp: shops.whatsapp, shopEmail: shops.contactEmail })
    .from(orders).leftJoin(shops, eq(shops.id, orders.shopId)).where(eq(orders.accessTokenHash, sha256(key))).orderBy(asc(orders.placedAt)).limit(10);
  if (!os.length) return [];
  const items = await db.select({ orderId: orderItems.orderId, name: orderItems.productName, option: orderItems.optionLabel, qty: orderItems.qty, unitPriceCents: orderItems.unitPriceCents })
    .from(orderItems).where(inArray(orderItems.orderId, os.map((x) => x.o.id))).orderBy(asc(orderItems.createdAt));
  const shipped = await Promise.all(os.map((x) => orderShipments(db, x.o.id)));
  return os.map(({ o, ...shop }, n) => ({
    reference: o.reference, status: o.status as OrderStatus, placedAt: o.placedAt, totalCents: o.totalCents, itemsCents: o.itemsCents, deliveryChargeCents: o.deliveryChargeCents,
    paymentMethod: o.paymentMethod, codCents: o.codAmountCents, customerName: o.customerName, city: o.city, district: o.district, phoneEnd: o.customerPhone.slice(-3),
    seller: shop.shopName ? { name: shop.shopName, handle: shop.shopHandle!, phone: shop.shopPhone, whatsapp: shop.shopWhatsapp, email: shop.shopEmail } : null,
    items: items.filter((i) => i.orderId === o.id).map(({ orderId: _, ...i }) => i),
    // Courier, waybill and the courier's own updates; never who booked it, notes from staff, or the recipient's name.
    shipments: shipped[n].map((s) => {
      const last = [...s.events].reverse().find((e) => e.applied && e.status !== "booked");
      return {
        courier: s.courier, trackingNumber: s.status === "booked" ? null : s.trackingNumber, link: s.status === "booked" ? null : trackingLink(s.trackingUrl, s.trackingNumber),
        status: s.status, deliveredAt: s.deliveredAt, last: last ? { status: last.status, at: last.occurredAt, location: last.location } : null,
      };
    }),
  }));
}

/** Variants a seller can put on a manual order: their shop's sellable listings with prices, Smart Price and stock. */
export async function manualOrderOptions(db: Db, actor: Actor, shopId: string) {
  if (!canAccessShop(actor.grants, shopId, "seller.orders.manage")) throw new AccessDenied();
  const entries = await shopCatalogue(db, shopId);
  // Resellers never learn who supplies a product: parcels are grouped by an opaque number, not the supplier's id.
  const parcelOf = new Map<string, string>();
  for (const e of entries) if (!parcelOf.has(e.product.organizationId)) parcelOf.set(e.product.organizationId, `p${parcelOf.size + 1}`);
  return entries.flatMap((e) => e.product.variants.map((v) => ({
    variantId: v.id, label: `${e.listing.title || e.product.name}${v.optionLabel ? ` · ${v.optionLabel}` : ""}`, sku: v.sku,
    name: e.listing.title || e.product.name, option: v.optionLabel ?? "",
    thumb: e.product.images[0] ? `/media/products/${e.product.images[0].id}-sm.webp` : "",
    priceCents: e.prices.get(v.id)!, smartCents: v.smartCents!, lowestCents: lowestSellingPrice(v.smartCents!, v.minPriceCents), stock: v.stock,
    deliveryCents: e.product.deliveryChargeCents, parcel: parcelOf.get(e.product.organizationId)!,
  })));
}

/**
 * People from this shop's own earlier orders, newest first, so a seller typing a new order can pick a returning customer
 * (or themselves as the sender) instead of typing everything again. A customer with two addresses is listed twice.
 */
export async function orderPeople(db: Db, actor: Actor, shopId: string) {
  if (!canAccessShop(actor.grants, shopId, "seller.orders.manage")) throw new AccessDenied();
  const rows = await db.select({
    customerName: orders.customerName, customerPhone: orders.customerPhone, customerPhone2: orders.customerPhone2, address: orders.address, city: orders.city, district: orders.district, postalCode: orders.postalCode,
    senderName: orders.senderName, senderPhone: orders.senderPhone, senderAddress: orders.senderAddress,
  }).from(orders).where(eq(orders.shopId, shopId)).orderBy(desc(orders.placedAt)).limit(1000);
  const customers = new Map<string, { customerName: string; customerPhone: string; customerPhone2: string; address: string; city: string; district: string; postalCode: string }>();
  const senders = new Map<string, { senderName: string; senderPhone: string; senderAddress: string }>();
  for (const r of rows) {
    const c = `${r.customerPhone}|${r.address.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "")}`;
    if (!customers.has(c) && customers.size < 300) customers.set(c, { customerName: r.customerName, customerPhone: r.customerPhone, customerPhone2: r.customerPhone2 ?? "", address: r.address, city: r.city, district: r.district, postalCode: r.postalCode ?? "" });
    const s = { senderName: r.senderName ?? "", senderPhone: r.senderPhone ?? "", senderAddress: r.senderAddress ?? "" }, k = Object.values(s).join("|").toLowerCase();
    if (k !== "||" && !senders.has(k) && senders.size < 20) senders.set(k, s);
  }
  return { customers: [...customers.values()], senders: [...senders.values()] };
}
