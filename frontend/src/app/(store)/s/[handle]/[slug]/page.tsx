import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import EnterShop from "@/components/store/EnterShop";
import ShopProduct from "@/components/store/ShopProduct";
import "@/styles/product.css";
import { sharedPart, shopMoved, storefrontItem } from "@/server/marketplace/pages";
import { resellerShare } from "@/server/marketplace/viewer";
import { site } from "@/config/site";
import { getDb } from "@/server/db/client";
import { productReviewSummary } from "@/server/reviews/service";

type P = { params: Promise<{ handle: string; slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { handle, slug } = await params;
  const data = await storefrontItem(handle, slug);
  if (!data) return { title: "Product not found", robots: { index: false } };
  const p = data.item;
  const image = p.img ? `${p.img}.webp` : "/og-gloma.jpg";
  return {
    title: `${p.name} · ${data.shop.name}`, description: p.blurb,
    alternates: { canonical: `/s/${handle}/${p.slug}` },
    openGraph: { title: p.name, description: p.blurb, url: `${site.url}/s/${handle}/${p.slug}`, images: [{ url: image, alt: p.name }] },
    twitter: { card: "summary_large_image", images: [image] },
  };
}

export default async function ShopProductPage({ params }: P) {
  const { handle, slug } = await params;
  const data = await storefrontItem(handle, slug);
  if (!data) {
    const clean = sharedPart(slug);
    if (clean) permanentRedirect(`/s/${handle}/${clean}`);
    const to = await shopMoved(handle); // renamed shop: old product links keep working
    if (to) permanentRedirect(`/s/${to}/${encodeURIComponent(slug)}`);
    notFound();
  }
  return (
    <>
      <EnterShop handle={data.shop.handle} name={data.shop.name} logo={data.shop.logoKey && `/media/shops/${data.shop.id}/logo?v=${data.shop.updatedAt.getTime()}`} />
      <ShopProduct p={data.item} shop={{ handle: data.shop.handle, name: data.shop.name }} related={data.related} reseller={await resellerShare(data.item.slug)} reviews={await productReviewSummary(await getDb(), data.item.id)} />
    </>
  );
}
