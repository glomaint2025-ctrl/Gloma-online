import "server-only";
/** Data for the public store pages, already shaped for the components. */
import { getDb } from "../db/client";
import { movedHandle } from "../auth/service";
import { marketplaceCatalogue, publicShop, shopCatalogue, type PublicShop } from "./service";
import { toStoreItem } from "./views";
import { viewerSeesSmart } from "./viewer";
import type { StoreItem } from "@/store/item";

const rrp = (p: Awaited<ReturnType<typeof marketplaceCatalogue>>[number]) => (id: string) => p.variants.find((v) => v.id === id)!.recommendedCents!;

export async function catalogueItem(slug: string): Promise<{ item: StoreItem; related: StoreItem[]; supplier: string } | null> {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  const db = await getDb();
  const withSmart = await viewerSeesSmart();
  const [p] = await marketplaceCatalogue(db, { slug });
  if (!p) return null;
  const item = toStoreItem(p, { priceOf: rrp(p), href: `/shop/${p.slug}`, withSmart });
  const others = p.categorySlug ? await marketplaceCatalogue(db, { categorySlug: p.categorySlug }) : [];
  const related = others.filter((x) => x.id !== p.id).slice(0, 4).map((x) => toStoreItem(x, { priceOf: rrp(x), href: `/shop/${x.slug}`, withSmart }));
  return { item, related, supplier: p.supplierName };
}

function shopItems(shop: PublicShop, entries: Awaited<ReturnType<typeof shopCatalogue>>, withSmart: boolean) {
  return entries.map((e) => ({
    featured: e.listing.featured,
    item: toStoreItem(e.product, {
      priceOf: (id) => e.prices.get(id)!, href: `/s/${shop.handle}/${e.product.slug}`, withSmart,
      shop: { handle: shop.handle, name: shop.name }, title: e.listing.title, description: e.listing.description,
    }),
  }));
}

export async function storefrontData(handle: string) {
  const db = await getDb();
  const shop = await publicShop(db, handle);
  if (!shop) return null;
  const [entries, withSmart] = await Promise.all([shopCatalogue(db, shop.id), viewerSeesSmart()]);
  return { shop, items: shopItems(shop, entries, withSmart) };
}

export async function storefrontItem(handle: string, slug: string) {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  const db = await getDb();
  const shop = await publicShop(db, handle);
  if (!shop) return null;
  const withSmart = await viewerSeesSmart();
  const [entry] = await shopCatalogue(db, shop.id, { slug });
  if (!entry) return null;
  const [item] = shopItems(shop, [entry], withSmart);
  const others = shopItems(shop, (await shopCatalogue(db, shop.id)).filter((e) => e.product.id !== entry.product.id), withSmart);
  return { shop, item: item.item, related: others.slice(0, 4).map((o) => o.item) };
}

/** For an earlier shop link (the shop was renamed): the link it has now, or null. */
/** Words copied onto the end of a shared link ("/s/my-shop My Shop on Gloma Online") are not part of it. Returns the part before them, or null when there are none. */
export function sharedPart(segment: string): string | null {
  let s = segment;
  try { s = decodeURIComponent(segment); } catch { /* not encoded text: used as it is */ }
  const first = s.trim().split(/\s+/)[0];
  return first && first !== s ? encodeURIComponent(first) : null;
}

export async function shopMoved(handle: string) {
  return movedHandle(await getDb(), handle);
}
