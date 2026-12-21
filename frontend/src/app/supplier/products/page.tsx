import Link from "next/link";
import { supplierContext } from "@/server/auth/current";
import { listOrgProducts } from "@/server/catalog/service";
import { formatLkr } from "@/server/lib/money";
import ProductRows from "@/components/admin/ProductRows";
import { Empty, fmtDate, PageHead, Tabs } from "@/components/admin/ui";

export const metadata = { title: "Products" };
const FILTERS = [["all", "All"], ["draft", "Drafts"], ["pending_review", "In review"], ["approved", "Approved"], ["rejected", "Need changes"]] as const;

export default async function SupplierProducts({ searchParams }: { searchParams: Promise<{ status?: string; archived?: string }> }) {
  const { status = "all", archived } = await searchParams;
  const { actor, org, db } = await supplierContext();
  const all = await listOrgProducts(db, actor, org.id);
  const rows = status === "all" ? all : all.filter((p) => p.status === status);
  return (
    <>
      <PageHead kicker="Supplier" title="Products" lead="Your catalogue. Resellers see a product only after Gloma Online approves it."
        actions={<><Link className="p-btn p-btn--line" href="/supplier/products/import">Import CSV</Link><Link className="p-btn" href="/supplier/products/new">Add product</Link></>} />
      {archived && <p className="s-ok" role="status" style={{ marginBottom: "1rem" }}>Product archived.</p>}
      <Tabs current={status} items={FILTERS.map(([k, l]) => ({ key: k, label: `${l} (${k === "all" ? all.length : all.filter((p) => p.status === k).length})`, href: k === "all" ? "/supplier/products" : `/supplier/products?status=${k}` }))} />
      {rows.length === 0 ? <Empty>No products here yet. <Link href="/supplier/products/new" style={{ textDecoration: "underline" }}>Add one</Link> or import a CSV file.</Empty> : (
        <ProductRows rows={rows.map((p) => ({ id: p.id, href: `/supplier/products/${p.id}`, name: p.name, status: p.status, cover: p.coverImageId,
          sub: <>{p.variantCount} option{p.variantCount === 1 ? "" : "s"} · updated {fmtDate(p.updatedAt)}</>,
          right: p.minCost === null ? undefined : <>{formatLkr(p.minCost)}<small>{p.variantCount > 1 ? "lowest price" : "your price"}</small></> }))} />
      )}
    </>
  );
}
