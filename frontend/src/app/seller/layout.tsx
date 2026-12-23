import type { Metadata } from "next";
import SellerFrame from "@/components/seller/SellerFrame";
import { requirePermission } from "@/server/auth/session";

export const metadata: Metadata = { title: { default: "Reseller hub", template: "%s · Reseller hub | Gloma Online" }, robots: { index: false } };

export default async function SellerLayout({ children }: { children: React.ReactNode }) {
  return <SellerFrame auth={await requirePermission("seller.access", "/seller")}>{children}</SellerFrame>;
}
