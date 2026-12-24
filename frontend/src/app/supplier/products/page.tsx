import Link from "next/link";
import { supplierContext } from "@/server/auth/current";
import { listOrgProducts } from "@/server/catalog/service";
import { formatLkr } from "@/server/lib/money";
import { Icon } from "@/components/ui/Icons";
import { Empty } from "@/components/admin/ui";

export const metadata = { title: "Products" };
const FILTERS = [["all", "All"], ["draft", "Drafts"], ["pending_review", "In review"], ["approved", "Approved"], ["rejected", "Needs changes"]] as const;

type Row = Awaited<ReturnType<typeof listOrgProducts>>[number];

/** Where a product stands, in the supplier's words: the tag on its photo and what happens next. */
function standing(p: Row): { tag: string; tone: "warn" | "ok" | "bad" | "muted"; next: string } {
  if (p.status === "pending_review") return { tag: "In review", tone: "warn", next: "Gloma Online is checking it now" };
  if (p.status === "rejected") return { tag: "Needs changes", tone: "bad", next: "Open it to see what to change" };
  if (p.status === "draft") return { tag: "Draft", tone: "muted", next: "Finish it and send it for approval" };
  return p.stock > 0 ? { tag: "On sale", tone: "ok", next: "Resellers can sell it now" } : { tag: "Approved", tone: "warn", next: "Approved. Add stock so resellers can sell it" };
}
const Tag = ({ p, newest }: { p: Row; newest?: boolean }) => {
  const s = standing(p);
  return <span className="myp-tag" data-tone={s.tone}>{newest && <><span>Newest</span> · </>}<span>{s.tag}</span></span>;
};
const priceOf = (p: Row) => (p.minCost === null ? null : formatLkr(p.minCost));

/** The supplier's products: filters and "Add product" at the side, the newest one large, the others as cards. */
export default async function SupplierProducts({ searchParams }: { searchParams: Promise<{ status?: string; archived?: string }> }) {
  const { status: asked, archived } = await searchParams;
  const status = FILTERS.some(([k]) => k === asked) ? asked! : "all";
  const { actor, org, db } = await supplierContext();
  const all = (await listOrgProducts(db, actor, org.id)).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const rows = status === "all" ? all : all.filter((p) => p.status === status);
  const [first, ...rest] = rows;
  return (
    <div className="myp">
      <header className="myp-side">
        <h1>Your products</h1>
        <p>Resellers see a product after Gloma Online approves it.</p>
        <Link className="p-btn myp-add" href="/supplier/products/new">+ Add product</Link>
        <nav aria-label="Filter">
          {FILTERS.map(([k, l]) => (
            <Link key={k} href={k === "all" ? "/supplier/products" : `/supplier/products?status=${k}`} aria-current={k === status ? "page" : undefined}>
              <span>{l}</span><b>{k === "all" ? all.length : all.filter((p) => p.status === k).length}</b>
            </Link>
          ))}
        </nav>
        <Link className="myp-csv" href="/supplier/products/import">Import CSV</Link>
      </header>
      <div className="myp-main">
        {archived && <p className="s-ok" role="status" style={{ marginBottom: "1rem" }}>Product archived.</p>}
        {!first ? <Empty>No products here yet. <Link href="/supplier/products/new" style={{ textDecoration: "underline" }}>Add one</Link> or import a CSV file.</Empty> : (
          <>
            <Link className="myp-feat" href={`/supplier/products/${first.id}`}>
              {first.coverImageId ? <img src={`/media/products/${first.coverImageId}.webp`} alt="" /> : <span className="myp-none"><Icon id="camera" size={40} /></span>}
              <span className="myp-feat__t">
                <Tag p={first} newest={first.id === all[0].id} />
                <strong>{first.name}</strong>
                <span className="myp-feat__b"><span>{standing(first).next}</span>{first.minCost !== null && <b>{priceOf(first)}</b>}</span>
              </span>
            </Link>
            {rest.length > 0 && (
              <ul className="myp-grid">
                {rest.map((p) => (
                  <li key={p.id}>
                    <Link className="myp-card" href={`/supplier/products/${p.id}`}>
                      {p.coverImageId ? <img src={`/media/products/${p.coverImageId}-sm.webp`} alt="" width={96} height={96} loading="lazy" /> : <span className="myp-none"><Icon id="camera" size={24} /></span>}
                      <span className="myp-card__t">
                        <strong>{p.name}</strong>
                        <small><span>{`${p.variantCount} option${p.variantCount === 1 ? "" : "s"}`}</span> · <span>{p.stock > 0 ? `${p.stock} in stock` : "No stock yet"}</span></small>
                        <span className="myp-card__b">{p.minCost !== null && <b>{priceOf(p)}</b>}<Tag p={p} /></span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}
