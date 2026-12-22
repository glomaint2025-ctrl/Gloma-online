import Link from "next/link";
import { notFound } from "next/navigation";
import { supplierContext } from "@/server/auth/current";
import { getProduct, MIN_IMAGES } from "@/server/catalog/service";
import { categoryOptions } from "@/server/catalog/views";
import { archiveProductAction, submitProductAction } from "@/server/catalog/actions";
import { centsToInput, formatLkr } from "@/server/lib/money";
import ProductEditor from "@/components/admin/ProductEditor";
import ProductPhotos from "@/components/admin/ProductPhotos";
import { ActionForm } from "@/components/admin/ActionForm";
import { fmtDateTime, PageHead, Status } from "@/components/admin/ui";

export const metadata = { title: "Product" };

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const { id } = await params;
  const { created } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { actor, org, db } = await supplierContext();
  const data = await getProduct(db, actor, id).catch(() => null);
  if (!data || data.product.organizationId !== org.id) notFound();
  const { product: p, variants, images, history } = data;
  const canSubmit = ["draft", "rejected"].includes(p.status);
  // What submitProduct() checks, shown up front so a draft is never left unsent without the supplier knowing why.
  const checks = [
    { label: "Category chosen", ok: !!p.categoryId },
    { label: "Description of 20+ characters", ok: p.description.trim().length >= 20 },
    { label: "An active variant", ok: variants.some((v) => v.active) },
    { label: `At least ${MIN_IMAGES} photos (${Math.min(images.length, MIN_IMAGES)} of ${MIN_IMAGES})`, ok: images.length >= MIN_IMAGES },
    { label: "Supplier account approved", ok: org.status === "approved" },
  ];
  const missing = checks.filter((c) => !c.ok).map((c) => c.label.toLowerCase());
  return (
    <>
      <PageHead kicker="Products" title={p.name} lead={<>Status: <Status value={p.status} />{p.submittedAt && p.status === "pending_review" ? <> · submitted {fmtDateTime(p.submittedAt)}</> : null}</>}
        actions={<Link className="p-btn p-btn--line" href="/supplier/products">All products</Link>} />
      {created && <p className="s-ok" role="status" style={{ marginBottom: "1rem" }}>Draft created. Now add photos, then submit it for review.</p>}
      {canSubmit && (
        <div className="s-note" style={{ marginBottom: "1rem" }}>
          <span><b>Not sent to Gloma Online yet.</b> {missing.length ? <>Before you can submit: {missing.join(", ")}.</> : <>Ready: press <b>Submit for review</b> so Gloma Online can approve it.</>}</span>
        </div>
      )}
      {p.status === "rejected" && p.reviewNote && <div className="s-note" style={{ marginBottom: "1rem", background: "var(--bad-bg)", color: "var(--bad)" }}><span><b>Changes needed:</b> {p.reviewNote}</span></div>}
      {p.status === "approved" && <div className="s-note" style={{ marginBottom: "1rem", background: "var(--good-bg)", color: "var(--good)" }}><span>Approved. Gloma Online set the price shoppers and resellers pay. Your price changes apply straight away, unless you raise it above Gloma Online&apos;s price: then the product goes back to review. Changes to the name, description, category, origin, warranty, returns, dispatch time, variants or photos go back to review.</span></div>}
      <div className="p-grid">
        <div>
          <section className="p-card" aria-labelledby="det-h">
            <h2 id="det-h">Details and variants</h2>
            <ProductEditor organizationId={org.id} categories={await categoryOptions(db, org.id)} product={{
              id: p.id, name: p.name, description: p.description, brand: p.brand, categoryId: p.categoryId,
              origin: p.origin, warranty: p.warranty, returnPolicy: p.returnPolicy, dispatchDays: p.dispatchDays,
              variants: variants.map((v) => ({
                id: v.id, sku: v.sku, optionLabel: v.optionLabel, cost: centsToInput(v.costCents), weightGrams: v.weightGrams ? String(v.weightGrams) : "",
                recommended: v.recommendedCents ? centsToInput(v.recommendedCents) : "", minPrice: v.minPriceCents ? centsToInput(v.minPriceCents) : "", active: v.active,
              })),
            }} />
          </section>
          <ProductPhotos product={p} images={images} canAdd={p.status !== "archived"} />
        </div>
        <aside>
          <section className="p-card" aria-labelledby="rev-h">
            <h2 id="rev-h">Review</h2>
            {canSubmit ? (
              <ActionForm action={submitProductAction} success="Submitted for review.">
                <input type="hidden" name="productId" value={p.id} />
                <ul className="p-checks" style={{ listStyle: "none", padding: 0, margin: "0 0 .8rem", fontSize: ".9rem", display: "grid", gap: ".3rem" }}>
                  {checks.map((c) => <li key={c.label} style={{ color: c.ok ? "var(--good)" : "var(--bad)" }}>{c.ok ? "✓" : "✗"} {c.label}</li>)}
                </ul>
                <button className="p-btn" type="submit" disabled={missing.length > 0}>Submit for review</button>
              </ActionForm>
            ) : <p style={{ fontSize: ".9rem" }}>{p.status === "pending_review" ? "Waiting for Gloma Online's review." : p.status === "approved" ? "Approved: listed on Gloma Online and available to resellers." : "Archived."}</p>}
          </section>
          <section className="p-card" aria-labelledby="hist-h">
            <h2 id="hist-h">Price history</h2>
            {history.length === 0 ? <p>—</p> : (
              <table className="p-table">
                <thead><tr><th>When</th><th>SKU</th><th className="num">Price</th></tr></thead>
                <tbody>{history.map((h) => (
                  <tr key={h.id}><td style={{ whiteSpace: "nowrap" }}>{fmtDateTime(h.createdAt)}</td><td className="mono">{h.sku}</td>
                    <td className="num mono">{h.oldCents !== null ? <><s style={{ color: "var(--muted)" }}>{formatLkr(h.oldCents)}</s> → </> : null}{formatLkr(h.newCents)}</td></tr>
                ))}</tbody>
              </table>
            )}
          </section>
          {p.status !== "archived" && (
            <section className="p-card">
              <form action={archiveProductAction}><input type="hidden" name="productId" value={p.id} /><button className="p-btn p-btn--line p-btn--sm" type="submit">Archive this product</button></form>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
