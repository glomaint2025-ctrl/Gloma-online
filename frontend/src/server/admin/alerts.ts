/**
 * Admin > Alerts: what Gloma Online staff are told when orders come in.
 * - sale: a reseller sold something; shop name and the reseller's profit (selling price − company price).
 * - price_changed: a reseller sold at a price different from the retail price Gloma Online set.
 * - order_to_approve: an order on Gloma Online's own catalogue waiting for approval.
 * Every new order also waits in Admin > Orders until staff approve it.
 * New products, suppliers and shops are read live (waitingForReview): they show until someone decides, never "read" away.
 */
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Db } from "../db/open";
import { adminAlerts, organizations, products, shops } from "../db/schema";
import { need, type Actor } from "../auth/actor";
import { staffCan } from "../auth/rbac";
import { formatLkr } from "../lib/money";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export type AlertLine = { productName: string; optionLabel: string; qty: number; priceCents: number; retailCents: number | null };

/** Writes the alerts for a newly placed order, inside the transaction that created it. */
export async function alertsForOrder(tx: Tx, o: { id: string; reference: string; shopId: string | null; channel: string }, lines: AlertLine[], resellerProfitCents: number, salesCents: number) {
  const items = lines.map((l) => `${l.qty} × ${l.productName}${l.optionLabel ? ` (${l.optionLabel})` : ""}`).join(", ");
  if (!o.shopId) {
    await tx.insert(adminAlerts).values({ kind: "order_to_approve", orderId: o.id, title: `New order ${o.reference} to approve`, body: `${items}. Total ${formatLkr(salesCents)}. Gloma Online catalogue order.` });
    return;
  }
  const [shop] = await tx.select({ name: shops.name }).from(shops).where(eq(shops.id, o.shopId));
  const name = shop?.name ?? "A reseller";
  await tx.insert(adminAlerts).values({
    kind: "sale", orderId: o.id, shopId: o.shopId, amountCents: resellerProfitCents,
    title: `${name} sold: profit ${formatLkr(resellerProfitCents)}`,
    body: `Order ${o.reference} (${o.channel}): ${items}. Sales ${formatLkr(salesCents)}. Waiting for your approval.`,
  });
  const changed = lines.filter((l) => l.retailCents !== null && l.priceCents !== l.retailCents);
  if (changed.length) {
    const detail = changed.map((l) => `${l.productName}${l.optionLabel ? ` (${l.optionLabel})` : ""}: sold at ${formatLkr(l.priceCents)}, retail price ${formatLkr(l.retailCents!)} (${l.priceCents > l.retailCents! ? "+" : "−"}${formatLkr(Math.abs(l.priceCents - l.retailCents!))})`).join("\n");
    const up = changed.some((l) => l.priceCents > l.retailCents!), down = changed.some((l) => l.priceCents < l.retailCents!);
    await tx.insert(adminAlerts).values({
      kind: "price_changed", orderId: o.id, shopId: o.shopId,
      title: `${name} ${up && !down ? "raised" : down && !up ? "lowered" : "changed"} the price`,
      body: `Order ${o.reference}:\n${detail}`,
    });
  }
}

export async function listAlerts(db: Db, actor: Actor, opts: { unreadOnly?: boolean; limit?: number } = {}) {
  need(actor, "orders.read_all");
  return db.select({ a: adminAlerts, shopName: shops.name }).from(adminAlerts).leftJoin(shops, eq(shops.id, adminAlerts.shopId))
    .where(opts.unreadOnly ? isNull(adminAlerts.readAt) : undefined)
    .orderBy(desc(adminAlerts.createdAt)).limit(opts.limit ?? 200);
}

export async function unreadAlertCount(db: Db) {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(adminAlerts).where(isNull(adminAlerts.readAt));
  return r?.n ?? 0;
}

export async function markAlertsRead(db: Db, actor: Actor, id?: string) {
  need(actor, "orders.read_all");
  await db.update(adminAlerts).set({ readAt: new Date() }).where(and(isNull(adminAlerts.readAt), id ? eq(adminAlerts.id, id) : undefined));
}

const PRODUCT_WAITS = eq(products.status, "pending_review");
const SUPPLIER_WAITS = inArray(organizations.status, ["pending_verification", "under_review"]);
const SHOP_WAITS = eq(shops.status, "pending_approval");

export type Waiting = { kind: "product" | "supplier" | "shop"; id: string; name: string; from: string | null; at: Date; href: string; /** Cover photo of a product. */ cover: string | null };

/** Products, suppliers and reseller shops nobody has decided on yet, oldest first; only the kinds this person may review. */
export async function waitingForReview(db: Db, actor: Actor): Promise<Waiting[]> {
  const can = (p: Parameters<typeof staffCan>[1]) => staffCan(actor.grants, p);
  const [ps, os, ss] = await Promise.all([
    can("products.review") ? db.select({ id: products.id, name: products.name, from: organizations.name, cover: sql<string | null>`(select i.id from product_images i where i.product_id = "products"."id" order by i.sort_order limit 1)`, at: sql<Date>`coalesce(${products.submittedAt}, ${products.createdAt})`.mapWith(products.createdAt) })
      .from(products).innerJoin(organizations, eq(organizations.id, products.organizationId)).where(PRODUCT_WAITS).orderBy(asc(products.submittedAt)).limit(100) : [],
    can("suppliers.review") ? db.select({ id: organizations.id, name: organizations.name, from: organizations.ownerName, at: organizations.createdAt }).from(organizations).where(SUPPLIER_WAITS).orderBy(asc(organizations.createdAt)).limit(100) : [],
    can("sellers.review") ? db.select({ id: shops.id, name: shops.name, at: shops.createdAt }).from(shops).where(SHOP_WAITS).orderBy(asc(shops.createdAt)).limit(100) : [],
  ]);
  return [
    ...ps.map((r) => ({ kind: "product" as const, ...r, href: `/admin/products/${r.id}` })),
    ...os.map((r) => ({ kind: "supplier" as const, ...r, cover: null, href: `/admin/suppliers/${r.id}` })),
    ...ss.map((r) => ({ kind: "shop" as const, ...r, cover: null, from: null, href: `/admin/sellers/${r.id}` })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());
}

/** How many of those there are, for the number on the Alerts menu. */
export async function waitingCount(db: Db, grants: Actor["grants"]) {
  const n = sql<number>`count(*)::int`;
  const rows = await Promise.all([
    staffCan(grants, "products.review") ? db.select({ n }).from(products).where(PRODUCT_WAITS) : [],
    staffCan(grants, "suppliers.review") ? db.select({ n }).from(organizations).where(SUPPLIER_WAITS) : [],
    staffCan(grants, "sellers.review") ? db.select({ n }).from(shops).where(SHOP_WAITS) : [],
  ]);
  return rows.reduce((t, [r]) => t + (r?.n ?? 0), 0);
}
