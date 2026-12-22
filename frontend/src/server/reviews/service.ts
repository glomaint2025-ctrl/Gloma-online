/**
 * Product reviews. Only a customer whose order was delivered can write one, through their private order link
 * (the same proof the order page uses), one per item bought. Staff can hide a review; hidden ones are never shown.
 */
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "../db/open";
import { orderItems, orders, productImages, productReviews, products, shops } from "../db/schema";
import { audit, rateLimit, type Ctx } from "../auth/service";
import { BusinessError, need, type Actor } from "../auth/actor";
import { sha256 } from "../lib/crypto";

const DONE = ["delivered", "completed"] as const;
const KEY = /^[A-Za-z0-9_-]{32}$/;
const ID = /^[0-9a-f-]{36}$/;

/** "Nimal Perera" → "Nimal P." Shown with a review, never the full name, phone or address. */
export const authorName = (full: string) => {
  const w = full.trim().split(/\s+/).filter(Boolean);
  return !w.length ? "Customer" : w.length === 1 ? w[0].slice(0, 30) : `${w[0].slice(0, 30)} ${w[w.length - 1][0].toUpperCase()}.`;
};

/** What a customer can review through their order link: items from delivered orders, with any review they wrote. */
export async function reviewableItems(db: Db, key: string) {
  if (!KEY.test(key)) return [];
  const rows = await db.select({
    itemId: orderItems.id, productId: orderItems.productId, name: orderItems.productName, option: orderItems.optionLabel, reference: orders.reference,
    imageId: sql<string | null>`(select pi.id from product_images pi where pi.product_id = ${orderItems.productId} order by pi.sort_order limit 1)`,
    rating: productReviews.rating, body: productReviews.body, hidden: productReviews.hidden,
  }).from(orderItems).innerJoin(orders, eq(orders.id, orderItems.orderId)).leftJoin(productReviews, eq(productReviews.orderItemId, orderItems.id))
    .where(and(eq(orders.accessTokenHash, sha256(key)), inArray(orders.status, [...DONE]))).orderBy(asc(orderItems.createdAt));
  // One review per product, even when the same product came as two options.
  const seen = new Set<string>();
  return rows.filter((r) => (seen.has(r.productId) ? false : (seen.add(r.productId), true)));
}

/** Saves (or changes) the customer's review of one item. */
export async function submitReview(db: Db, key: string, input: { itemId: string; rating: number; body: string }, ctx: Ctx) {
  if (!KEY.test(key) || !ID.test(input.itemId)) throw new BusinessError("This review link isn't valid.", "invalid");
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) throw new BusinessError("Choose 1 to 5 stars.", "invalid", "rating");
  // Plain text only: control characters removed, spaces tidied, at most 1000 characters.
  const body = input.body.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (body.length > 1000) throw new BusinessError("Keep the review under 1000 characters.", "invalid", "body");
  if (!(await rateLimit(db, `review:${sha256(key).slice(0, 16)}`, 30, 3600_000))) throw new BusinessError("Too many changes. Try again later.", "rate_limited");
  const [it] = await db.select({ id: orderItems.id, productId: orderItems.productId, orderId: orders.id, shopId: orders.shopId, customer: orders.customerName, status: orders.status })
    .from(orderItems).innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(and(eq(orderItems.id, input.itemId), eq(orders.accessTokenHash, sha256(key))));
  if (!it) throw new BusinessError("This review link isn't valid.", "invalid");
  if (!(DONE as readonly string[]).includes(it.status)) throw new BusinessError("You can review this once your order is delivered.", "not_delivered");
  const [old] = await db.select().from(productReviews).where(eq(productReviews.orderItemId, it.id));
  if (old?.hidden) throw new BusinessError("This review was removed by Gloma Online and can't be changed.", "hidden");
  await db.insert(productReviews).values({ productId: it.productId, orderId: it.orderId, orderItemId: it.id, shopId: it.shopId, rating: input.rating, body, author: authorName(it.customer) })
    .onConflictDoUpdate({ target: productReviews.orderItemId, set: { rating: input.rating, body, createdAt: ctx.now ?? new Date() } });
  await audit(db, ctx, old ? "review.updated" : "review.created", { targetType: "product", targetId: it.productId, metadata: { rating: input.rating } });
}

export type ReviewSummary = { count: number; average: number; stars: number[]; list: { id: string; rating: number; body: string; author: string; at: Date }[] };

/** Shown on a product page: the average, how many of each star, and the latest reviews (text first). */
export async function productReviewSummary(db: Db, productId: string, limit = 12): Promise<ReviewSummary> {
  if (!ID.test(productId)) return { count: 0, average: 0, stars: [0, 0, 0, 0, 0], list: [] };
  const where = and(eq(productReviews.productId, productId), eq(productReviews.hidden, false));
  const [dist, list] = await Promise.all([
    db.select({ rating: productReviews.rating, n: sql<number>`count(*)::int` }).from(productReviews).where(where).groupBy(productReviews.rating),
    db.select({ id: productReviews.id, rating: productReviews.rating, body: productReviews.body, author: productReviews.author, at: productReviews.createdAt })
      .from(productReviews).where(where).orderBy(sql`(${productReviews.body} = '')`, desc(productReviews.createdAt)).limit(limit),
  ]);
  const stars = [1, 2, 3, 4, 5].map((s) => dist.find((d) => d.rating === s)?.n ?? 0);
  const count = stars.reduce((a, b) => a + b, 0);
  const average = count ? stars.reduce((a, n, i) => a + n * (i + 1), 0) / count : 0;
  return { count, average: Math.round(average * 10) / 10, stars, list };
}

/** Average stars and count for several products at once (cards). */
export async function ratingsFor(db: Db, productIds: string[]) {
  const ids = productIds.filter((x) => ID.test(x));
  if (!ids.length) return new Map<string, { average: number; count: number }>();
  const rows = await db.select({ id: productReviews.productId, avg: sql<number>`avg(${productReviews.rating})::float`, n: sql<number>`count(*)::int` })
    .from(productReviews).where(and(inArray(productReviews.productId, ids), eq(productReviews.hidden, false))).groupBy(productReviews.productId);
  return new Map(rows.map((r) => [r.id, { average: Math.round(r.avg * 10) / 10, count: r.n }]));
}

/** Admin > Reviews: the latest reviews with their product and shop. */
export async function adminReviews(db: Db, actor: Actor, opts: { hidden?: boolean; low?: boolean } = {}) {
  need(actor, "products.review");
  const conds = [];
  if (opts.hidden !== undefined) conds.push(eq(productReviews.hidden, opts.hidden));
  if (opts.low) conds.push(sql`${productReviews.rating} <= 2`);
  return db.select({
    id: productReviews.id, rating: productReviews.rating, body: productReviews.body, author: productReviews.author, at: productReviews.createdAt, hidden: productReviews.hidden,
    productId: products.id, product: products.name, shop: shops.name, reference: orders.reference,
    imageId: sql<string | null>`(select pi.id from ${productImages} pi where pi.product_id = ${products.id} order by pi.sort_order limit 1)`,
  }).from(productReviews).innerJoin(products, eq(products.id, productReviews.productId)).innerJoin(orders, eq(orders.id, productReviews.orderId))
    .leftJoin(shops, eq(shops.id, productReviews.shopId)).where(conds.length ? and(...conds) : undefined).orderBy(desc(productReviews.createdAt)).limit(200);
}

export async function setReviewHidden(db: Db, actor: Actor, id: string, hidden: boolean, ctx: Ctx) {
  need(actor, "products.review");
  if (!ID.test(id)) throw new BusinessError("Review not found.", "not_found");
  const [r] = await db.update(productReviews).set({ hidden, hiddenBy: hidden ? actor.userId : null }).where(eq(productReviews.id, id)).returning({ productId: productReviews.productId });
  if (!r) throw new BusinessError("Review not found.", "not_found");
  await audit(db, ctx, hidden ? "review.hidden" : "review.shown", { actor: actor.userId, targetType: "product", targetId: r.productId, metadata: { review: id } });
}
