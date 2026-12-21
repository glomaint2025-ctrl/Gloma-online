import "server-only";
import { and, eq } from "drizzle-orm";
import { site } from "@/config/site";
import { getDb } from "../db/client";
import { shops } from "../db/schema";
import { shopCatalogue } from "./service";
import { getAuth } from "../auth/session";
import { hasPermission } from "../auth/rbac";

/** Smart Prices are shown only to signed-in sellers (they are what sellers pay; shoppers never see them). */
export async function viewerSeesSmart() {
  const auth = await getAuth();
  return !!auth && !auth.mfaPending && hasPermission(auth.grants, "seller.access");
}

/**
 * Gloma Online's own catalogue (/shop) is for approved resellers choosing products, and for staff.
 * Customers buy only from a reseller's shop (/s/[handle]), so that every sale belongs to a reseller.
 */
export async function viewerMayBrowse() {
  const auth = await getAuth();
  return !!auth && !auth.mfaPending && (hasPermission(auth.grants, "seller.access") || hasPermission(auth.grants, "admin.access"));
}

/** For a signed-in reseller with an approved shop: their own shop's link to a product, or null when they don't sell it yet. */
export type ResellerShare = { shopName: string; link: { url: string; priceCents: number } | null };

export async function resellerShare(slug: string): Promise<ResellerShare | null> {
  if (!(await viewerSeesSmart())) return null;
  const shopId = (await getAuth())!.grants.find((g) => g.role === "seller" && g.shopId)?.shopId;
  if (!shopId) return null;
  const db = await getDb();
  const [shop] = await db.select().from(shops).where(and(eq(shops.id, shopId), eq(shops.status, "approved")));
  if (!shop) return null;
  const [entry] = await shopCatalogue(db, shop.id, { slug });
  const prices = entry?.product.variants.map((v) => entry.prices.get(v.id)!) ?? [];
  return { shopName: shop.name, link: prices.length ? { url: `${site.url}/s/${shop.handle}/${slug}`, priceCents: Math.min(...prices) } : null };
}
