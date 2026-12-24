import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { requirePermission } from "@/server/auth/session";
import { actorOf } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { categories } from "@/server/db/schema";
import { getProduct } from "@/server/catalog/service";
import { categoryOptions } from "@/server/catalog/views";
import { archiveProductAction, reviewProductAction, setProductPricesAction } from "@/server/catalog/actions";
import { deliverySettings } from "@/server/orders/service";
import { centsToInput, formatLkr } from "@/server/lib/money";
import { ActionForm, FieldError } from "@/components/admin/ActionForm";
import PriceEditor from "@/components/admin/PriceEditor";
import ProductEditor from "@/components/admin/ProductEditor";
import ProductPhotos from "@/components/admin/ProductPhotos";
import ProductPreview from "@/components/admin/ProductPreview";
import { fmtDateTime, PageHead, Status } from "@/components/admin/ui";

export const metadata = { title: "Review product" };

export default async function ReviewProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ added?: string }> }) {
  const { id } = await params;
  const { added } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const auth = await requirePermission("products.review", "/admin/products");
  const db = await getDb();
  const data = await getProduct(db, actorOf(auth), id);
  if (!data) notFound();
  const { product: p, variants, images, org, history } = data;
  const [cat] = p.categoryId ? await db.select({ name: categories.name }).from(categories).where(eq(categories.id, p.categoryId)) : [];
  const ship = await deliverySettings(db);
  const active = variants.filter((v) => v.active);
  // Only what the editor needs: this goes to the browser.
  const priced = active.map(({ id, sku, optionLabel, costCents, recommendedCents, minPriceCents, smartCents, originalCents }) => ({ id, sku, optionLabel, costCents, recommendedCents, minPriceCents, smartCents, originalCents }));
  return (
    <>
      <PageHead kicker="Products" title={p.name} lead={<><Status value={p.status} /> · {org.name}{org.status !== "approved" && <> · <span>Supplier</span> <Status value={org.status} /></>}</>}
        actions={<><Link className="p-btn p-btn--line" href="/admin/catalogue">Catalogue</Link><Link className="p-btn p-btn--line" href="/admin/products">All products</Link></>} />
      {added && p.status === "approved" && <p className="s-ok" role="status" style={{ marginBottom: "1rem" }}>Product added. It is on sale to resellers now. <Link href="/admin/products/new" style={{ textDecoration: "underline" }}>Add another</Link></p>}
      {p.status === "pending_review" && (
        <div className="rv-wait" role="note"><p><b>Not approved yet.</b> <span>Resellers can&apos;t see this product until you check it and press Approve.</span></p><a className="p-btn p-btn--sm" href="#decision">Go to the decision</a></div>
      )}
      <section className="p-card" aria-labelledby="pv-h" style={{ marginBottom: "1.2rem" }}>
        <h2 id="pv-h">Preview on Gloma Online</h2>
        <ProductPreview p={p} category={cat?.name ?? null} images={images} variants={variants} />
      </section>
      <div className="p-grid">
        <div>
          <section className="p-card" id="decision" style={{ scrollMarginTop: "7rem" }}><h2>Decision</h2>
            {p.deliveryChargeCents !== null && ship.costCents !== null && p.deliveryChargeCents < ship.costCents && (
              <p className="pe__warn" role="status" style={{ marginBottom: ".8rem" }}>{`The delivery charge (${formatLkr(p.deliveryChargeCents)}) is less than the courier cost (${formatLkr(ship.costCents)}). The reseller's earnings pay the difference on each order.`}</p>
            )}
            {p.status !== "pending_review" ? <p style={{ fontSize: ".9rem" }}>Not waiting for review.{p.reviewedAt && <> Last decision {fmtDateTime(p.reviewedAt)}.</>}{p.reviewNote && <><br />Note: {p.reviewNote}</>}</p> : (
              <>
                <ActionForm action={reviewProductAction} success="Approved and listed." confirmText="Approve this product with these prices? Resellers can see it and sell it straight away." confirmYes="Yes, approve">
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
          {p.status !== "archived" && (
            <>
              <section className="p-card"><details className="ap-more"><summary>Edit details and options</summary>
                <ProductEditor staff standardDelivery={ship.chargeCents === null ? null : formatLkr(ship.chargeCents)} organizationId={org.id} categories={await categoryOptions(db)} product={{
                  id: p.id, name: p.name, description: p.description, brand: p.brand, categoryId: p.categoryId,
                  origin: p.origin, warranty: p.warranty, returnPolicy: p.returnPolicy, deliveryCharge: p.deliveryChargeCents === null ? "" : centsToInput(p.deliveryChargeCents),
                  variants: variants.map((v) => ({
                    id: v.id, sku: v.sku, optionLabel: v.optionLabel, cost: centsToInput(v.costCents), weightGrams: v.weightGrams ? String(v.weightGrams) : "",
                    recommended: v.recommendedCents ? centsToInput(v.recommendedCents) : "", minPrice: v.minPriceCents ? centsToInput(v.minPriceCents) : "", active: v.active,
                  })),
                }} />
              </details></section>
              <ProductPhotos product={p} images={images} canAdd />
            </>
          )}
        </div>
        <aside>
          <section className="p-card"><h2>Details</h2>
            <dl className="p-dl">
              <dt>Category</dt><dd>{cat?.name ?? "—"}</dd>
              <dt>Brand</dt><dd>{p.brand ?? "—"}</dd>
              <dt>Delivery charge</dt><dd>{p.deliveryChargeCents === null ? <>Standard{ship.chargeCents !== null && <> ({formatLkr(ship.chargeCents)})</>}</> : p.deliveryChargeCents === 0 ? "Free" : formatLkr(p.deliveryChargeCents)}</dd>
              <dt>Description</dt><dd style={{ whiteSpace: "pre-wrap" }}>{p.description || "—"}</dd>
            </dl>
          </section>
          <section className="p-card"><h2>Supplier price history</h2>
            {history.length === 0 && <p style={{ fontSize: ".9rem", color: "var(--muted)" }}>The supplier has not changed the price.</p>}
            <ul className="gx-history">
              {history.map((h) => <li key={h.id}><span className="mono">{h.sku}</span><b>{h.oldCents !== null ? `${formatLkr(h.oldCents)} → ` : ""}{formatLkr(h.newCents)}</b><small>{fmtDateTime(h.createdAt)}</small></li>)}
            </ul>
          </section>
          {p.status !== "archived" && (
            <section className="p-card"><h2>Take off sale</h2>
              <p style={{ fontSize: ".9rem", color: "var(--muted)", marginBottom: ".8rem" }}>Resellers and shoppers no longer see it. Orders already placed stay as they are. This can&apos;t be undone here.</p>
              <form action={archiveProductAction}><input type="hidden" name="productId" value={p.id} /><button className="p-btn p-btn--line p-btn--sm" type="submit">Archive this product</button></form>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
