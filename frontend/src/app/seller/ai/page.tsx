import type { Metadata } from "next";
import AiStudioView from "@/components/seller/AiStudioView";
import { requirePermission } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { getTrendingProducts } from "@/server/ai/service";

export const metadata: Metadata = { title: "AI Marketing Studio" };
export const dynamic = "force-dynamic";

export default async function SellerAiPage() {
  await requirePermission("seller.access", "/seller/ai");
  const rows = await getTrendingProducts(await getDb());

  return (
    <AiStudioView
      products={rows.map((r) => ({
        ...r,
        companyCents: Number(r.companyCents ?? 0),
        retailCents: Number(r.retailCents ?? 0),
        availableStock: Number(r.availableStock ?? 0),
      }))}
    />
  );
}
