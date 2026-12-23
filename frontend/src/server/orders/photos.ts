import "server-only";
import { asc, eq, inArray } from "drizzle-orm";
import type { Db } from "../db/client";
import { orderItems, productImages } from "../db/schema";

/** One product photo (its id) for each order, by order id. Pass only orders the viewer may already see. */
export async function orderPhotos(db: Db, orderIds: string[]): Promise<Map<string, string>> {
  if (!orderIds.length) return new Map();
  const rows = await db.select({ orderId: orderItems.orderId, imageId: productImages.id })
    .from(orderItems).innerJoin(productImages, eq(productImages.productId, orderItems.productId))
    .where(inArray(orderItems.orderId, orderIds)).orderBy(asc(orderItems.createdAt), asc(productImages.sortOrder));
  const out = new Map<string, string>();
  for (const r of rows) if (!out.has(r.orderId)) out.set(r.orderId, r.imageId);
  return out;
}

/** The first photo (its id) of each order line's product, by order line id. Pass only lines the viewer may already see. */
export async function itemPhotos(db: Db, itemIds: string[]): Promise<Map<string, string>> {
  if (!itemIds.length) return new Map();
  const rows = await db.select({ itemId: orderItems.id, imageId: productImages.id })
    .from(orderItems).innerJoin(productImages, eq(productImages.productId, orderItems.productId))
    .where(inArray(orderItems.id, itemIds)).orderBy(asc(productImages.sortOrder));
  const out = new Map<string, string>();
  for (const r of rows) if (!out.has(r.itemId)) out.set(r.itemId, r.imageId);
  return out;
}

/** The first photo (its id) of each product, by product id. */
export async function productPhotos(db: Db, productIds: string[]): Promise<Map<string, string>> {
  if (!productIds.length) return new Map();
  const rows = await db.select({ productId: productImages.productId, imageId: productImages.id })
    .from(productImages).where(inArray(productImages.productId, productIds)).orderBy(asc(productImages.sortOrder));
  const out = new Map<string, string>();
  for (const r of rows) if (!out.has(r.productId)) out.set(r.productId, r.imageId);
  return out;
}
