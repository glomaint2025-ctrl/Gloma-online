import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import EnterShop from "@/components/store/EnterShop";
import SellerStorefront from "@/components/store/SellerStorefront";
import { sharedPart, shopMoved, storefrontData } from "@/server/marketplace/pages";
import { site } from "@/config/site";

export async function generateMetadata({ params }: { params: Promise<{ handle: string }> }): Promise<Metadata> {
  const data = await storefrontData((await params).handle);
  if (!data) return { title: "Shop not found", robots: { index: false } };
  const { shop, items } = data;
  const description = shop.description?.slice(0, 160) || `Shop ${shop.name} on Gloma Online. Cash on delivery, island-wide.`;
  // The address changes when the shop changes its photos: WhatsApp and Facebook keep showing the old photo for an address they have seen.
  const image = shop.coverKey ? `/media/shops/${shop.id}/cover?v=${shop.updatedAt.getTime()}` : items[0]?.item.img ? `${items[0].item.img}.webp` : "/og-gloma.jpg";
  return {
    title: shop.name, description,
    alternates: { canonical: `/s/${shop.handle}` },
    openGraph: { title: shop.name, description, url: `${site.url}/s/${shop.handle}`, images: [{ url: image, alt: shop.name }] },
    twitter: { card: "summary_large_image", images: [image] },
  };
}

export default async function StorefrontPage({ params, searchParams }: { params: Promise<{ handle: string }>; searchParams: Promise<{ q?: string | string[] }> }) {
  const { handle } = await params;
  const data = await storefrontData(handle);
  if (!data) {
    const clean = sharedPart(handle);
    if (clean) permanentRedirect(`/s/${clean}`);
    const to = await shopMoved(handle); // renamed shop: old links keep working
    if (to) permanentRedirect(`/s/${to}`);
    notFound();
  }
  const raw = (await searchParams).q;
  const q = ((Array.isArray(raw) ? raw[0] : raw) ?? "").trim().slice(0, 60);
  return (
    <>
      <EnterShop handle={data.shop.handle} name={data.shop.name} logo={data.shop.logoKey && `/media/shops/${data.shop.id}/logo?v=${data.shop.updatedAt.getTime()}`} />
      <SellerStorefront shop={data.shop} items={data.items} q={q} />
    </>
  );
}
