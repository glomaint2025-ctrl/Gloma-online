import Link from "next/link";
import { requirePermission } from "@/server/auth/session";
import { actorOf } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { reviewQueue } from "@/server/catalog/service";
import ProductRows from "@/components/admin/ProductRows";
import { Empty, fmtDateTime, PageHead, Tabs } from "@/components/admin/ui";

export const metadata = { title: "Products" };
const FILTERS = [["pending_review", "To review"], ["approved", "Approved"], ["rejected", "Changes requested"]] as const;

export default async function ProductQueue({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const sp = await searchParams;
  const status = (FILTERS.find(([k]) => k === sp.status)?.[0] ?? "pending_review") as "pending_review";
  const auth = await requirePermission("products.review", "/admin/products");
  const rows = await reviewQueue(await getDb(), actorOf(auth), status);
  const add = <Link className="p-btn" href="/admin/products/new">+ Add product</Link>;
  return (
    <>
      <PageHead kicker="Admin" title="Products" lead="Add a product yourself, or approve what suppliers send in. Approving needs a company price; the product is then available to resellers."
        actions={add} />
      <Tabs current={status} items={FILTERS.map(([k, l]) => ({ key: k, label: l, href: `/admin/products?status=${k}` }))} />
      {rows.length === 0 ? <Empty>{status === "pending_review" ? "No products are waiting for review." : status === "approved" ? "No products on sale yet." : "No products were sent back."}<span style={{ display: "block", marginTop: "1rem" }}>{add}</span></Empty> : (
        <ProductRows rows={rows.map((p) => ({ id: p.id, href: `/admin/products/${p.id}`, name: p.name, status: p.status, cover: p.cover,
          sub: <>{p.supplier} · {status === "pending_review" ? `submitted ${fmtDateTime(p.submittedAt)}` : `updated ${fmtDateTime(p.updatedAt)}`}</> }))} />
      )}
    </>
  );
}
