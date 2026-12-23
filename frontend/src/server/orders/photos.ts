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
