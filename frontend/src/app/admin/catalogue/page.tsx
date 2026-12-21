import { requirePermission } from "@/server/auth/session";
import { actorOf } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { staffCan } from "@/server/auth/rbac";
import { adminCatalogue, LOW_STOCK, type StockFilter } from "@/server/warehouse/service";
import CatalogueBrowser from "@/components/admin/CatalogueBrowser";
import { PageHead } from "@/components/admin/ui";

export const metadata = { title: "Catalogue" };
const STOCK: StockFilter[] = ["all", "in", "low", "out", "smarttime"];

/** Every product on sale, with the supplier's price to Gloma Online and Gloma Online's price to resellers. Filtering happens in the browser. */
export default async function AdminCatalogue({ searchParams }: { searchParams: Promise<{ supplier?: string; stock?: string; q?: string }> }) {
  const sp = await searchParams;
  const auth = await requirePermission("products.review", "/admin/catalogue");
  const actor = actorOf(auth);
  const { items, suppliers } = await adminCatalogue(await getDb(), actor);
  return (
    <>
      <PageHead kicker="Admin" title="Catalogue" lead="Every product on sale. Open one to change its prices, or add goods that reach Gloma Online's own warehouse so orders can ship from it." />
      <CatalogueBrowser suppliers={suppliers} canStock={staffCan(actor.grants, "orders.support")} low={LOW_STOCK}
        initial={{ q: typeof sp.q === "string" ? sp.q : "", supplier: suppliers.find((s) => s.id === sp.supplier)?.id ?? "", stock: STOCK.find((s) => s === sp.stock) ?? "all" }}
        items={items.map((p) => {
          const v = p.variants.reduce((a, x) => ((x.smartCents ?? Infinity) < (a.smartCents ?? Infinity) ? x : a), p.variants[0]);
          return {
            id: p.id, name: p.name, supplierId: p.organizationId, supplier: p.supplierName, category: p.categoryName,
            text: [p.name, p.brand, p.categoryName, p.description, ...p.variants.map((x) => x.sku)].filter(Boolean).join(" ").toLowerCase(),
            cover: p.images[0] ?? null, retail: v.recommendedCents, company: v.smartCents, cost: v.costCents,
            supplierStock: p.supplierStock, ourStock: p.smarttimeStock,
            variants: p.variants.map((x) => ({ id: x.id, label: x.optionLabel || x.sku, ours: x.smarttimeOnHand })),
          };
        })} />
    </>
  );
}
