import Link from "next/link";
import { requirePermission } from "@/server/auth/session";
import { actorOf } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { adminProducts } from "@/server/catalog/service";
import ProductGallery from "@/components/admin/ProductGallery";
import { Empty, fmtDate, PageHead } from "@/components/admin/ui";

export const metadata = { title: "Products" };
const FILTERS = [["approved", "Approved"], ["pending_review", "To review"], ["rejected", "Changes requested"]] as const;
const NONE = { approved: "No products on sale yet.", pending_review: "No products are waiting for review.", rejected: "No products were sent back." };

export default async function AdminProducts({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const sp = await searchParams;
  const status = FILTERS.find(([k]) => k === sp.status)?.[0] ?? "approved";
  const auth = await requirePermission("products.review", "/admin/products");
  const { items, counts } = await adminProducts(await getDb(), actorOf(auth), status);
  const add = <Link className="p-btn" href="/admin/products/new">+ Add product</Link>;
  return (
    <>
      <PageHead kicker="Admin" title="Products" lead="Add a product yourself, or approve what suppliers send in. Approving needs a company price; the product is then available to resellers."
        actions={add} />
      <div className="pg-tabs">
        <nav className="p-tabs" aria-label="Filter">
          {FILTERS.map(([k, l]) => (
            <Link key={k} href={`/admin/products?status=${k}`} aria-current={k === status ? "page" : undefined} data-alert={k === "pending_review" && !!counts[k]}>{l}<span>{counts[k] ?? 0}</span></Link>
          ))}
        </nav>
      </div>
      {items.length === 0 ? <Empty>{NONE[status]}<span style={{ display: "block", marginTop: "1rem" }}>{add}</span></Empty> : (
        <ProductGallery key={status} items={items.map((p) => ({
          id: p.id, name: p.name, supplier: p.supplier, category: p.category, cover: p.cover, options: p.options, stock: p.stock,
          cost: p.costCents, company: p.companyCents, retail: p.retailCents,
          when: status === "pending_review" ? `Sent ${fmtDate(p.submittedAt)}` : status === "rejected" ? `Updated ${fmtDate(p.updatedAt)}` : null,
          text: [p.name, p.brand, p.category, p.supplier, ...p.skus].filter(Boolean).join(" ").toLowerCase(),
        }))} />
      )}
    </>
  );
}
