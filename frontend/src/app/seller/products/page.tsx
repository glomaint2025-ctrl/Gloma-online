import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { sellerContext } from "@/server/auth/current";
import { myListings, type ListingIssue } from "@/server/marketplace/service";
import { removeListingAction } from "@/server/marketplace/actions";
import { site } from "@/config/site";
import ListingDialog, { type DialogProduct } from "@/components/seller/ListingDialog";
import ListingGrid from "@/components/seller/ListingGrid";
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
  const showing = mine.filter((m) => m.visible).length;
  const profits = mine.filter((m) => m.visible).flatMap((m) => m.rows.map((x) => x.profitCents)).filter((x): x is number => x !== null && x > 0);
  const readOnly = shop.status === "suspended" || shop.status === "closed";

  return (
    <>
      <div className="d-top">
        <div>
          <h1>My products</h1>
          <p>What your shop sells, at your prices. Share a product to start selling it.</p>
        </div>
        <div className="d-actions">
          <Link className="s-btn s-btn--ink s-btn--sm" href="/shop"><Icon id="plus" size={16} /> Find products</Link>
        </div>
      </div>
      {readOnly && <p className="s-field__err" role="alert" style={{ marginBottom: "1rem" }}>Your shop is {shop.status}. Products can&apos;t be changed.</p>}

      {mine.length === 0 ? (
        <section className="d-card">
          <div className="s-empty">
            <h2>Your shop has no products yet</h2>
            <p>Pick products from the catalogue and set your prices.</p>
            <Link className="s-btn s-btn--ink s-btn--sm" href="/shop" style={{ marginTop: "1.2rem" }}>Find products</Link>
          </div>
        </section>
      ) : (
        <>
          <dl className="mp-sum">
            <div><dt>{shop.status === "approved" ? "Showing in your shop" : "Ready to show"}</dt><dd>{showing}<small> of {mine.length}</small></dd></div>
            <div data-warn={mine.length > showing}><dt>Hidden from customers</dt><dd>{mine.length - showing}</dd></div>
            <div><dt>Most you earn on one sale</dt><dd>{profits.length ? r(Math.max(...profits)) : "—"}</dd></div>
          </dl>
          <ListingGrid items={mine.map((m) => {
            const p = m.product;
            const name = m.listing.title || m.productName;
            const url = p ? `${site.url}/s/${shop.handle}/${p.slug}` : "";
            const priced = m.rows.filter((x) => x.priceCents !== null).sort((a, b) => a.priceCents! - b.priceCents!);
            const lead = priced[0] ?? m.rows[0];
            const many = m.rows.length > 1;
            const stock = m.rows.reduce((n, x) => n + x.variant.stock, 0);
            const dp: DialogProduct | null = p && {
              id: p.id, name: p.name, thumb: thumbOf(p.images), supplierDescription: p.description,
              variants: m.rows.filter((x) => x.variant.smartCents !== null).map((x) => ({
                id: x.variant.id, label: x.variant.optionLabel || "Standard", smart: x.variant.smartCents! / 100, lowest: x.lowestCents! / 100,
                recommended: x.variant.recommendedCents === null ? null : x.variant.recommendedCents / 100, stock: x.variant.stock,
                price: x.priceCents === null ? null : x.priceCents / 100,
              })),
            };
            return {
              id: m.listing.id, search: `${name} ${m.productName}`, attention: !m.visible || m.issues.length > 0,
              card: (
                <li key={m.listing.id} className="lp-item" data-hidden={!m.visible}>
                  <div className="lp-item__img">
                    {p ? <Link className="lp-item__look" href={`/shop/${p.slug}`} aria-label={`See details of ${name}`} tabIndex={-1}>
                      {p.images[0] ? <img src={`/media/products/${p.images[0].id}-sm.webp`} alt="" width={p.images[0].width} height={p.images[0].height} loading="lazy" /> : <Icon id="box" size={34} />}
                      <span className="lp-item__peek" aria-hidden="true"><Icon id="search" size={15} /> See details</span>
                    </Link> : <Icon id="box" size={34} />}
                    <span className="lp-item__state" data-on={m.visible}>{m.visible ? (shop.status === "approved" ? "Showing in your shop" : "Shows once your shop is approved") : "Hidden from your shop"}</span>
                    {m.listing.featured && <span className="lp-item__feat">Featured</span>}
                  </div>
                  <div className="lp-item__body">
                    <h2>{p ? <Link className="lp-item__name" href={`/shop/${p.slug}`}>{name}</Link> : name}</h2>
                    <p className="lp-item__meta">{p && <>{p.categoryName ?? "Product"} · {stock > 0 ? `${stock} in stock` : "out of stock"}</>}</p>
                    {m.issues.length > 0 && <ul className="lp-issues">{m.issues.map((i) => <li key={i}>{ISSUE[i]}</li>)}</ul>}
                    {lead && (
                      <dl className="lp-item__nums">
                        <div><dt>You pay</dt><dd>{r(lead.variant.smartCents)}</dd></div>
                        <div><dt>{many ? "Your price from" : "Your price"}</dt><dd>{r(lead.priceCents)}</dd></div>
                        <div className="lp-item__earn" data-loss={lead.profitCents !== null && lead.profitCents < 0}><dt>You earn</dt><dd>{r(lead.profitCents)}</dd></div>
                      </dl>
                    )}
                    {many && (
                      <details className="lp-item__opts">
                        <summary>{m.rows.length} options <Icon id="chevron" size={15} /></summary>
                        <table>
                          <thead><tr><th>Option</th><th>You pay</th><th>Price</th><th>You earn</th></tr></thead>
                          <tbody>{m.rows.map((x) => (
                            <tr key={x.variant.id}><td>{x.variant.optionLabel || "Standard"}<small>{x.variant.stock} in stock</small></td><td>{r(x.variant.smartCents)}</td><td>{r(x.priceCents)}</td><td data-loss={x.profitCents !== null && x.profitCents < 0}>{r(x.profitCents)}</td></tr>
                          ))}</tbody>
                        </table>
                      </details>
                    )}
                    {m.listing.stockLimit !== null && <p className="lp-limit"><Icon id="box" size={14} /> Your shop shows at most {m.listing.stockLimit} of each option</p>}
                    <div className="lp-item__acts">
                      {p && m.visible && shop.status === "approved" && (
                        <ShareTools name={name} url={url} price={lead.priceCents === null ? undefined : r(lead.priceCents)} text={`${name}: ${r(lead.priceCents)}`} description={m.listing.description || p.description} photos={p.images.map((i) => `/media/products/${i.id}`)} />
                      )}
                      {dp && !readOnly && dp.variants.length > 0 && <ListingDialog mode="edit" shopId={shop.id} handle={shop.handle} product={dp} listing={m.listing} label="Edit price" />}
                      {!readOnly && (
                        <ActionForm action={removeListingAction} className="lp-item__rm" confirmText={`Remove ${m.productName} from your shop?`}>
                          <input type="hidden" name="listingId" value={m.listing.id} />
                          <input type="hidden" name="handle" value={shop.handle} />
                          <button type="submit" aria-label={`Remove ${m.productName} from your shop`} title="Remove from your shop"><Icon id="trash" size={18} /></button>
                        </ActionForm>
                      )}
                    </div>
                  </div>
                </li>
              ),
            };
          })} />
          <p className="lp-foot">You earn = your price − what you pay, before delivery and other fees. If the price you pay goes up, a product can be hidden until you update your price.</p>
        </>
      )}
    </>
  );
}
