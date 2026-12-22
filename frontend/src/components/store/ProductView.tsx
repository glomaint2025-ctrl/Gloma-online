"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import ProductCard, { ProductImg, lineFor } from "./ProductCard";
import { Icon } from "@/components/ui/Icons";
import ShareButton from "./ShareButton";
import ShareTiles from "@/components/seller/ShareTiles";
import type { ResellerShare } from "@/server/marketplace/viewer";
import { ORIGINS } from "@/store/data";
import { marginPct, rs, type StoreItem } from "@/store/item";
import { useStore } from "@/store/state";
import Stars from "./Stars";
import ProductReviews from "./ProductReviews";
import type { ReviewSummary } from "@/server/reviews/service";

const days = (n: number | null) => (n === null ? null : n === 0 ? "Same day" : `${n} working day${n === 1 ? "" : "s"}`);

/**
 * One product, in Gloma Online's catalogue (/shop/[slug]) or a seller's shop (/s/[handle]/[slug]).
 * `back` is where the breadcrumb starts (the catalogue or the shop). Shoppers get one Share button; `reseller` (signed-in
 * resellers only) adds the link to the product in their own shop, so sales from it are theirs.
 */
export default function ProductView({ p, related, back, reseller = null, supplier, add: addToShop = null, reviews = null }: {
  p: StoreItem; related: StoreItem[]; back: { href: string; label: string }; reseller?: ResellerShare | null;
  reviews?: ReviewSummary | null;
  supplier?: string; // catalogue only: resellers see who supplies it, customers never do
  add?: React.ReactNode; // catalogue only: the "Add to my shop" button
}) {
  const { add, setDrawer, seller, canSeeSmart } = useStore();
  const router = useRouter();
  const firstInStock = p.variants.find((v) => v.stock > 0) ?? p.variants[0];
  const [vid, setVid] = useState(firstInStock.id);
  const v = p.variants.find((x) => x.id === vid) ?? firstInStock;
  const [qty, setQty] = useState(1);
  const [photo, setPhoto] = useState(0);
  const [added, setAdded] = useState(false);
  const [zoom, setZoom] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => setQty((n) => Math.max(1, Math.min(n, v.stock || 1))), [v]);

  // Seller calculator: from the Smart Price up to twice the suggested price.
  const smart = v.smart;
  const [sell, setSell] = useState(v.price);
  useEffect(() => setSell(v.price), [v]);
  const prof = smart !== undefined ? Math.round((sell - smart) * 100) / 100 : 0;

  const level = v.stock <= 0 ? "out" : v.stock <= 5 ? "low" : "ok";
  const img = p.images[photo];
  const onMove = (e: React.MouseEvent) => {
    const r = frame.current!.getBoundingClientRect();
    const el = frame.current!.querySelector("img");
    if (el) el.style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
  };
  const buy = (go: boolean) => {
    add(lineFor(p, v), qty);
    if (go) return router.push("/checkout");
    setAdded(true); setDrawer(true); window.setTimeout(() => setAdded(false), 1600);
  };

  return (
    <div className="s-wrap">
      <nav className="s-crumbs" aria-label="Breadcrumb">
        <Link href={back.href}>{back.label}</Link><span aria-hidden="true">/</span>
        {!p.shop && p.category ? <><Link href={`/shop?cat=${p.category}`}>{p.categoryLabel}</Link><span aria-hidden="true">/</span></> : <><span>{p.categoryLabel}</span><span aria-hidden="true">/</span></>}
        <span aria-current="page">No. {p.no}</span>
      </nav>

      <div className="s-pd">
        <div className="s-pd__media">
          <div ref={frame} className="s-frame" style={{ ["--tint" as string]: p.tint }} data-zoom={zoom}
            onMouseEnter={() => setZoom(true)} onMouseLeave={() => setZoom(false)} onMouseMove={onMove}>
            <ProductImg p={p} base={img} sizes="(max-width: 900px) 100vw, 55vw" priority />
            <span className="s-frame__no">No. {p.no}</span>
            {img && <span className="s-frame__hint" aria-hidden="true">Hover to zoom</span>}
          </div>
          {p.images.length > 1 && (
            <div className="s-thumbs" role="group" aria-label="Photos">
              {p.images.map((im, i) => (
                <button key={im.base} type="button" aria-pressed={i === photo} onClick={() => setPhoto(i)} aria-label={`Photo ${i + 1} of ${p.images.length}`}>
                  <img src={`${im.base}-sm.webp`} alt="" width={72} height={72} loading="lazy" />
                </button>
              ))}
            </div>
          )}
          <div className="s-tags">
            {p.origin && <span className="s-tag">{ORIGINS[p.origin].label}{ORIGINS[p.origin].si ? ` · ${ORIGINS[p.origin].si}` : ""}</span>}
            <span className="s-tag">{p.categoryLabel}</span>
            {p.brand && <span className="s-tag">{p.brand}</span>}
            <span className="s-tag">Cash on delivery</span>
          </div>
        </div>

        <div>
          <p className="s-label">{p.shop ? `Sold by ${p.shop.name}` : supplier ? `Supplied by ${supplier}` : p.categoryLabel}</p>
          <h1 style={{ marginTop: ".5rem" }}>{p.name}</h1>
          {reviews && reviews.count > 0 && <a className="rs-line" href="#reviews"><Stars value={reviews.average} /> <b>{reviews.average.toFixed(1)}</b> <span>({reviews.count} review{reviews.count === 1 ? "" : "s"})</span></a>}
          <p className="s-pd__blurb">{p.blurb}</p>

          <div className="s-price">
            <b>{rs(v.price)}</b>
            <span className="s-stock" data-level={level}>{level === "out" ? "Sold out" : level === "low" ? `Only ${v.stock} left` : `In stock · ${v.stock}`}</span>
            {p.shop && <ShareButton title={p.name} text={`${p.name}: ${rs(v.price)}`} />}
          </div>
          {!p.shop && <p className="s-buy__note">Suggested selling price. Customers can&apos;t open this page: they buy from your shop link.</p>}

          {p.variants.length > 1 && (
            <fieldset className="s-opts">
              <legend className="s-label">Option</legend>
              {p.variants.map((x) => (
                <label key={x.id} className="s-opt" data-off={x.stock <= 0}>
                  <input type="radio" name="variant" value={x.id} checked={x.id === v.id} onChange={() => setVid(x.id)} />
                  <span>{x.label}<small>{rs(x.price)}{x.stock <= 0 ? " · sold out" : ""}</small></span>
                </label>
              ))}
            </fieldset>
          )}

          {p.shop && <><div className="s-buy">
            <div className="s-qty">
              <button type="button" onClick={() => setQty((n) => Math.max(1, n - 1))} aria-label="One less"><Icon id="minus" size={17} /></button>
              <output aria-live="polite" aria-label="Quantity">{qty}</output>
              <button type="button" onClick={() => setQty((n) => Math.min(Math.max(1, v.stock), 20, n + 1))} aria-label="One more"><Icon id="plus" size={16} /></button>
            </div>
            <button className="s-btn s-btn--ink" type="button" disabled={v.stock <= 0} onClick={() => buy(false)}>
              <Icon id={added ? "check" : "bag"} size={18} /> {v.stock <= 0 ? "Sold out" : added ? "Added to cart" : "Add to cart"}
            </button>
            <button className="s-btn s-btn--blue" type="button" disabled={v.stock <= 0} onClick={() => buy(true)}>Buy now</button>
          </div>
          <p className="s-buy__note"><Icon id="check" size={15} /> No account needed. Pay cash when it arrives.</p></>}

          <ul className="s-facts">
            <li><Icon id="truck" size={20} /><span>Dispatch<b>{days(p.dispatchDays) ?? "Ask us"}</b></span></li>
            <li><Icon id="shield" size={20} /><span>Warranty<b>{p.warranty ?? "No warranty"}</b></span></li>
            <li><Icon id="wallet" size={20} /><span>Payment<b>Cash on delivery</b></span></li>
          </ul>

          {reseller && (
            <section className="s-resell" aria-labelledby="resell-title">
              <p className="s-label">Only you see this · Reseller</p>
              {reseller.link ? (
                <>
                  <h2 id="resell-title">Share from {reseller.shopName}</h2>
                  <p>Orders from this link are yours. Your price: {rs(reseller.link.priceCents / 100)}.</p>
                  <ShareTiles url={reseller.link.url} text={`${p.name}: ${rs(reseller.link.priceCents / 100)}`} label="Product link in your shop" />
                </>
              ) : (
                <>
                  <h2 id="resell-title">Sell this in {reseller.shopName}</h2>
                  <p>Add it to your shop to get your own link and earn from each order.</p>
                  {addToShop ?? <Link className="s-btn s-btn--ink s-btn--sm" href={`/shop/${p.slug}`}><Icon id="store" size={16} /> Add to my shop</Link>}
                </>
              )}
            </section>
          )}

          {canSeeSmart && (seller || !p.shop) && smart !== undefined && (
            <section className="s-studio" aria-labelledby="studio-title">
              <div className="s-studio__head">
                <div>
                  <p className="s-label">For resellers · Margin calculator</p>
                  <h2 id="studio-title">Try a price, see your margin</h2>
                </div>
                <Icon id="coins" size={30} />
              </div>
              <div className="s-studio__row">
                <div><span className="s-label">Company price</span><b>{rs(smart)}</b></div>
                <div><span className="s-label">You sell at</span><b>{rs(sell)}</b></div>
                <div><span className="s-label">Your margin</span><b className="up">{rs(prof)} · {marginPct(sell, smart)}%</b></div>
              </div>
              <label className="sr-only" htmlFor="studio-range">Selling price to try</label>
              <input id="studio-range" className="s-range" type="range" min={Math.ceil(smart)} max={Math.max(Math.ceil(smart) + 50, Math.round(v.price * 2))} step={10} value={sell}
                onChange={(e) => setSell(Number(e.target.value))} aria-valuetext={`${rs(sell)}, margin ${rs(prof)}`} />
              <div className="s-range__ends"><span>{rs(Math.ceil(smart))}</span><span>Shown here {rs(v.price)}</span><span>{rs(Math.max(Math.ceil(smart) + 50, Math.round(v.price * 2)))}</span></div>
              <div className="s-studio__foot">
                <p>Before delivery and other fees. The supplier may set a higher lowest price.</p>
              </div>
            </section>
          )}

          {p.details.length > 0 && (
            <ol className="s-details" aria-label="Details">
              {p.details.map((d, i) => <li key={`${i}-${d}`}><span>{String(i + 1).padStart(2, "0")}</span>{d}</li>)}
            </ol>
          )}
          {p.returnPolicy && <p className="s-policy"><b>Returns:</b> {p.returnPolicy}</p>}
        </div>
      </div>

      {reviews && <ProductReviews r={reviews} />}

      {related.length > 0 && (
        <section className="s-section">
          <div className="s-section__head">
            <h2>{p.shop ? `More from ${p.shop.name}` : "You may also like"}</h2>
            <Link className="s-btn s-btn--line s-btn--sm" href={p.shop ? `/s/${p.shop.handle}` : `/shop?cat=${p.category}`}>{p.shop ? "Whole shop" : `More in ${p.categoryLabel}`}</Link>
          </div>
          <div className="s-grid s-grid--4">
            {related.map((x) => <ProductCard key={x.id} p={x} />)}
          </div>
        </section>
      )}
    </div>
  );
}
