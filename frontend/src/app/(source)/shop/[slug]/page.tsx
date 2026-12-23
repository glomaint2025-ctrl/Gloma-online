import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CatalogueClosed from "@/components/store/CatalogueClosed";
import SellerProduct from "@/components/seller/SellerProduct";
import { dialogProduct } from "@/components/seller/dialog-product";
import ProductView from "@/components/store/ProductView";
import { sellerShops } from "@/server/auth/current";
import { getAuth } from "@/server/auth/session";
import { hasPermission } from "@/server/auth/rbac";
import { getDb } from "@/server/db/client";
import { loadSellable } from "@/server/marketplace/service";
import { catalogueItem } from "@/server/marketplace/pages";
import { productReviewSummary } from "@/server/reviews/service";
import { resellerShare, viewerMayBrowse } from "@/server/marketplace/viewer";

type P = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const data = (await viewerMayBrowse()) ? await catalogueItem((await params).slug) : null;
  return { title: data?.item.name ?? "Catalogue", robots: { index: false } };
}

export default async function ProductPage({ params }: P) {
  const { slug } = await params;
  if (!(await viewerMayBrowse())) return <CatalogueClosed next={/^[a-z0-9-]{1,80}$/.test(slug) ? `/shop/${slug}` : "/shop"} />;
  const data = await catalogueItem(slug);
  if (!data) notFound();
  const db = await getDb();
  const [auth, reseller, [full], reviews] = await Promise.all([getAuth(), resellerShare(slug), loadSellable(db, { slug }), productReviewSummary(db, data.item.id)]);
  const [shop] = await sellerShops(auth!);
  const staff = !hasPermission(auth!.grants, "seller.access"); // resellers never see who supplies a product
  if (!staff) return <SellerProduct p={data.item} related={data.related} reviews={reviews} reseller={reseller} shop={shop ? { id: shop.id, handle: shop.handle } : null} sell={full ? dialogProduct(full) : null} />;
  return (
    <ProductView p={data.item} related={data.related} back={{ href: "/shop", label: "Catalogue" }} supplier={staff ? data.supplier : undefined} reseller={reseller} reviews={reviews} />
  );
}
