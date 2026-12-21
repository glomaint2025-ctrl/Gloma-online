import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { sellerContext } from "@/server/auth/current";
import { myListings, type ListingIssue } from "@/server/marketplace/service";
import { removeListingAction } from "@/server/marketplace/actions";
import { site } from "@/config/site";
import ListingDialog, { type DialogProduct } from "@/components/seller/ListingDialog";
import ShareTools from "@/components/seller/ShareTools";
import { ActionForm } from "@/components/admin/ActionForm";
import { rs } from "@/store/item";
import { Icon } from "@/components/ui/Icons";

export const metadata: Metadata = { title: "My products" };

const ISSUE: Record<ListingIssue, string> = {
  unavailable: "No longer available from the supplier: hidden from your shop.",
  no_smart_price: "Gloma Online hasn't priced this yet: hidden from your shop.",
  price_below_minimum: "Your price is now below the lowest allowed: update it to show this option.",
  missing_price: "An option has no price yet: set it to show that option.",
  out_of_stock: "Out of stock at the supplier.",
};
const r = (cents: number | null) => (cents === null ? "—" : rs(cents / 100));
const thumbOf = (imgs: { id: string }[]) => (imgs[0] ? `/media/products/${imgs[0].id}-sm.webp` : "");

/** The products a reseller sells. Finding new ones happens in the catalogue (/shop). */
export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const sp = await searchParams;
  if (sp.tab === "discover" || sp.q) redirect(sp.q ? `/shop?q=${encodeURIComponent(sp.q)}` : "/shop"); // where the old list was
  const { actor, shop, db } = await sellerContext();
  if (!shop) return <div className="d-card"><div className="s-empty"><h2>No shop yet</h2><p>Your account has no shop. Contact Gloma Online.</p></div></div>;
  const mine = await myListings(db, actor, shop.id);
  const readOnly = shop.status === "suspended" || shop.status === "closed";

  return (
    <>
      <div className="d-top">
        <div>
          <p className="s-label">{mine.length} in your shop</p>
          <h1>My products</h1>
          <p>What your shop sells, at your prices. Change a price, share a link, or add more from the catalogue.</p>
        </div>
        <div className="d-actions">
          <Link className="s-btn s-btn--ink s-btn--sm" href="/shop"><Icon id="plus" size={16} /> Find products</Link>
        </div>
      </div>
      {readOnly && <p className="s-field__err" role="alert" style={{ marginBottom: "1rem" }}>Your shop is {shop.status}. Products can&apos;t be changed.</p>}

        <section className="d-card">
          {mine.length === 0 ? (
            <div className="s-empty">
              <h2>Your shop has no products yet</h2>
              <p>Pick products from the catalogue and set your prices.</p>
              <Link className="s-btn s-btn--ink s-btn--sm" href="/shop" style={{ marginTop: "1.2rem" }}>Find products</Link>
            </div>
          ) : (
            <ul className="lp-mine">
              {mine.map((m) => {
                const p = m.product;
                const url = p ? `${site.url}/s/${shop.handle}/${p.slug}` : "";
                const dp: DialogProduct | null = p && {
                  id: p.id, name: p.name, thumb: thumbOf(p.images), supplierDescription: p.description,
                  variants: m.rows.filter((x) => x.variant.smartCents !== null).map((x) => ({
                    id: x.variant.id, label: x.variant.optionLabel || "Standard", smart: x.variant.smartCents! / 100, lowest: x.lowestCents! / 100,
                    recommended: x.variant.recommendedCents === null ? null : x.variant.recommendedCents / 100, stock: x.variant.stock,
                    price: x.priceCents === null ? null : x.priceCents / 100,
                  })),
                };
                return (
                  <li key={m.listing.id} className="lp-item" data-hidden={!m.visible}>
                    <div className="lp-item__head">
                      {p?.images[0] ? <img src={thumbOf(p.images)} alt="" width={64} height={64} loading="lazy" /> : <span className="p-thumb" />}
                      <div className="nm">
                        <b>{m.listing.title || m.productName}</b>
                        <small>{p && <>{p.supplierName} · </>}{m.listing.featured && <span className="lp-in">Featured</span>} {m.visible ? (shop.status === "approved" ? "Showing in your shop" : "Ready: shows once your shop is approved") : "Hidden from your shop"}</small>
                      </div>
                      <div className="d-acts">
                        {dp && !readOnly && dp.variants.length > 0 && <ListingDialog mode="edit" shopId={shop.id} handle={shop.handle} product={dp} listing={m.listing} />}
                        {!readOnly && (
                          <ActionForm action={removeListingAction} className="" confirmText={`Remove ${m.productName} from your shop?`}>
                            <input type="hidden" name="listingId" value={m.listing.id} />
                            <input type="hidden" name="handle" value={shop.handle} />
                            <button type="submit" className="s-btn s-btn--sm s-btn--line" aria-label={`Remove ${m.productName} from your shop`}>Remove</button>
                          </ActionForm>
                        )}
                      </div>
                    </div>
                    {m.issues.length > 0 && <ul className="lp-issues">{m.issues.map((i) => <li key={i}>{ISSUE[i]}</li>)}</ul>}
                    {m.rows.length > 0 && (
                      <div className="p-scroll">
                        <table className="p-table lp-table">
                          <thead><tr><th>Option</th><th className="num">Stock</th><th className="num">Company price</th><th className="num">Your price</th><th className="num">Margin</th></tr></thead>
                          <tbody>
                            {m.rows.map((x) => (
                              <tr key={x.variant.id}>
                                <td className="lp-opt">{x.variant.optionLabel || "Standard"} <span className="mono" style={{ color: "var(--muted)" }}>{x.variant.sku}</span></td>
                                <td className="num mono" data-label="Stock">{x.variant.stock}</td>
                                <td className="num mono" data-label="Company price">{r(x.variant.smartCents)}</td>
                                <td className="num mono" data-label="Your price">{r(x.priceCents)}</td>
                                <td className="num mono" data-label="Margin" style={{ color: x.profitCents !== null && x.profitCents < 0 ? "var(--bad)" : "var(--good)" }}>{r(x.profitCents)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                    {p && m.visible && shop.status === "approved" && (
                      <ShareTools url={url} text={`${m.listing.title || p.name}: ${r(Math.min(...m.rows.map((x) => x.priceCents ?? Infinity)))}`}
                        description={m.listing.description || p.description} photos={p.images.map((i) => `/media/products/${i.id}`)} />
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="lp-foot">Margin = your price − Company price, before delivery and other fees. If Gloma Online or the supplier changes a price, options below the new lowest price are hidden until you update them.</p>
        </section>
    </>
  );
}
