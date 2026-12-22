import type { Metadata } from "next";
import { sellerContext } from "@/server/auth/current";
import { site } from "@/config/site";
import { myListings } from "@/server/marketplace/service";
import ShopStudio, { type PreviewProduct } from "@/components/seller/ShopStudio";

export const metadata: Metadata = { title: "My shop" };

const STATUS: Record<string, string> = { approved: "Live", suspended: "Suspended", closed: "Closed" };

export default async function ShopPage() {
  const { shop, actor, db } = await sellerContext();
  if (!shop) return <div className="d-card"><div className="s-empty"><h2>No shop yet</h2><p>Your account has no shop. Contact Gloma Online.</p></div></div>;
  // What customers find in the shop right now, in the order the shop shows them (featured first).
  const products: PreviewProduct[] = (await myListings(db, actor, shop.id)).filter((m) => m.visible && m.product).map((m) => {
    const prices = m.rows.map((x) => x.priceCents).filter((x): x is number => x !== null);
    return { id: m.listing.id, name: m.listing.title || m.productName, href: `/s/${shop.handle}/${m.product!.slug}`, photo: m.product!.images[0] ? `/media/products/${m.product!.images[0].id}-sm.webp` : null, price: Math.min(...prices) / 100, from: prices.length > 1, featured: m.listing.featured };
  });
  const v = `?v=${shop.updatedAt.getTime()}`;
  return (
    <>
      <div className="d-top">
        <div>
          <h1>My shop <span className="ms-status" data-live={shop.status === "approved"}>{STATUS[shop.status] ?? "Waiting for approval"}</span></h1>
          <p>Set up how your shop looks. The preview changes as you type; customers see it after you save.</p>
        </div>
      </div>
      <ShopStudio
        products={products}
        url={`${site.url}/s/${shop.handle}`}
        shop={{
          id: shop.id, handle: shop.handle, approved: shop.status === "approved", locked: shop.status === "suspended" || shop.status === "closed",
          logo: shop.logoKey && `/media/shops/${shop.id}/logo${v}`, cover: shop.coverKey && `/media/shops/${shop.id}/cover${v}`,
        }}
        initial={{
          name: shop.name, description: shop.description ?? "", brandColor: shop.brandColor ?? "#0b1638", contactEmail: shop.contactEmail ?? "", contactPhone: shop.contactPhone ?? "", whatsapp: shop.whatsapp ?? "",
          facebookUrl: shop.facebookUrl ?? "", instagramUrl: shop.instagramUrl ?? "", tiktokUrl: shop.tiktokUrl ?? "", deliveryPolicy: shop.deliveryPolicy ?? "", returnPolicy: shop.returnPolicy ?? "",
        }}
      />
    </>
  );
}
