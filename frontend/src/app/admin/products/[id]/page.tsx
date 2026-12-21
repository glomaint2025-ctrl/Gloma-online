import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { requirePermission } from "@/server/auth/session";
import { actorOf } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { categories } from "@/server/db/schema";
import { getProduct } from "@/server/catalog/service";
import { reviewProductAction, setProductPricesAction } from "@/server/catalog/actions";
import { formatLkr } from "@/server/lib/money";
import { ActionForm, FieldError } from "@/components/admin/ActionForm";
import PriceEditor from "@/components/admin/PriceEditor";
import ProductPreview from "@/components/admin/ProductPreview";
import { fmtDateTime, PageHead, Status } from "@/components/admin/ui";

export const metadata = { title: "Review product" };

export default async function ReviewProduct({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const auth = await requirePermission("products.review", "/admin/products");
  const db = await getDb();
  const data = await getProduct(db, actorOf(auth), id);
  if (!data) notFound();
  const { product: p, variants, images, org, history } = data;
  const [cat] = p.categoryId ? await db.select({ name: categories.name }).from(categories).where(eq(categories.id, p.categoryId)) : [];
  const active = variants.filter((v) => v.active);
  // Only what the editor needs: this goes to the browser.
  const priced = active.map(({ id, sku, optionLabel, costCents, recommendedCents, minPriceCents, smartCents, originalCents }) => ({ id, sku, optionLabel, costCents, recommendedCents, minPriceCents, smartCents, originalCents }));
  return (
    <>
      <PageHead kicker="Product review" title={p.name} lead={<><Status value={p.status} /> · {org.name} <Status value={org.status} /></>}
        actions={<><Link className="p-btn p-btn--line" href="/admin/catalogue">Catalogue</Link><Link className="p-btn p-btn--line" href="/admin/products">Review queue</Link></>} />
      <section className="p-card" aria-labelledby="pv-h" style={{ marginBottom: "1.2rem" }}>
        <h2 id="pv-h">Preview on Gloma Online</h2>
        <ProductPreview p={p} category={cat?.name ?? null} images={images} variants={variants} />
      </section>
      <div className="p-grid">
        <div>
          <section className="p-card"><h2>Decision</h2>
            {p.status !== "pending_review" ? <p style={{ fontSize: ".9rem" }}>Not waiting for review.{p.reviewedAt && <> Last decision {fmtDateTime(p.reviewedAt)}.</>}{p.reviewNote && <><br />Note: {p.reviewNote}</>}</p> : (
              <>
                <ActionForm action={reviewProductAction} success="Approved and listed.">
                  <input type="hidden" name="productId" value={p.id} /><input type="hidden" name="decision" value="approve" />
                  <PriceEditor variants={priced} />
                  <FieldError name="prices" />
                  <div><button className="p-btn" type="submit">Approve with these prices</button></div>
                </ActionForm>
                <details className="gx-reject"><summary>Send back for changes…</summary>
                  <ActionForm action={reviewProductAction} success="Sent back to the supplier.">
                    <input type="hidden" name="productId" value={p.id} /><input type="hidden" name="decision" value="reject" />
                    <div className="s-field"><label htmlFor="rv-note">What needs to change (the supplier sees this)</label><textarea id="rv-note" name="note" rows={3} maxLength={1000} /><FieldError name="note" /></div>
                    <div><button className="p-btn p-btn--bad" type="submit">Request changes</button></div>
                  </ActionForm>
                </details>
              </>
            )}
          </section>
          {p.status === "approved" && active.length > 0 && (
            <section className="p-card" aria-labelledby="pp-h"><h2 id="pp-h">Prices</h2>
              <ActionForm action={setProductPricesAction} success="Prices saved. New orders use them; placed orders keep theirs.">
                <input type="hidden" name="productId" value={p.id} />
                <PriceEditor variants={priced} />
                <FieldError name="prices" />
                <div><button className="p-btn" type="submit">Save prices</button></div>
              </ActionForm>
            </section>
          )}
          <section className="p-card"><h2>Variants</h2>
            <div className="p-scroll"><table className="p-table">
              <thead><tr><th>Option</th><th className="num">Supplier price</th><th className="num">Company price</th><th className="num">Retail</th><th className="num">Weight</th><th>Active</th></tr></thead>
              <tbody>{variants.map((v) => <tr key={v.id}><td>{v.optionLabel || "Standard"}<span className="o-sub mono">{v.sku}</span></td><td className="num mono">{formatLkr(v.costCents)}</td><td className="num mono">{v.smartCents == null ? "—" : formatLkr(v.smartCents)}</td><td className="num mono">{v.recommendedCents == null ? "—" : formatLkr(v.recommendedCents)}</td><td className="num">{v.weightGrams ? `${v.weightGrams} g` : "—"}</td><td>{v.active ? "Yes" : "No"}</td></tr>)}</tbody>
            </table></div>
          </section>
        </div>
        <aside>
          <section className="p-card"><h2>Details</h2>
            <dl className="p-dl">
              <dt>Category</dt><dd>{cat?.name ?? "—"}</dd>
              <dt>Brand</dt><dd>{p.brand ?? "—"}</dd>
              <dt>Description</dt><dd style={{ whiteSpace: "pre-wrap" }}>{p.description || "—"}</dd>
            </dl>
          </section>
          <section className="p-card"><h2>Supplier price history</h2>
            {history.length === 0 && <p style={{ fontSize: ".9rem", color: "var(--muted)" }}>The supplier has not changed the price.</p>}
            <ul className="gx-history">
              {history.map((h) => <li key={h.id}><span className="mono">{h.sku}</span><b>{h.oldCents !== null ? `${formatLkr(h.oldCents)} → ` : ""}{formatLkr(h.newCents)}</b><small>{fmtDateTime(h.createdAt)}</small></li>)}
            </ul>
          </section>
        </aside>
      </div>
    </>
  );
}
