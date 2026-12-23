"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import ProductCard, { ProductImg } from "./ProductCard";
import { Icon } from "@/components/ui/Icons";
import ResellerTools from "./ResellerTools";
import type { ResellerShare } from "@/server/marketplace/viewer";
import { ORIGINS } from "@/store/data";
import { rs, type StoreItem } from "@/store/item";
import Stars from "./Stars";
import ProductReviews from "./ProductReviews";
import type { ReviewSummary } from "@/server/reviews/service";

const days = (n: number | null) => (n === null ? null : n === 0 ? "Same day" : `${n} working day${n === 1 ? "" : "s"}`);

/**
 * One product in Gloma Online's catalogue (/shop/[slug]), for resellers and staff: nothing is bought here.
 * Customers see ShopProduct, on the page of the shop that sells it.
 */
export default function ProductView({ p, related, back, reseller = null, supplier, add: addToShop = null, reviews = null }: {
  p: StoreItem; related: StoreItem[]; back: { href: string; label: string }; reseller?: ResellerShare | null;
  reviews?: ReviewSummary | null;
  supplier?: string; // catalogue only: resellers see who supplies it, customers never do
  add?: React.ReactNode; // catalogue only: the "Add to my shop" button
}) {
  const firstInStock = p.variants.find((v) => v.stock > 0) ?? p.variants[0];
  const [vid, setVid] = useState(firstInStock.id);
  const v = p.variants.find((x) => x.id === vid) ?? firstInStock;
  const [photo, setPhoto] = useState(0);
  const [zoom, setZoom] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const touch = useRef<number | null>(null);
  const n = p.images.length;
  const go = (d: number) => setPhoto((i) => (i + d + n) % n);
  const onKeyPhoto = (e: React.KeyboardEvent) => { if (n > 1 && e.key === "ArrowRight") go(1); if (n > 1 && e.key === "ArrowLeft") go(-1); };

  const level = v.stock <= 0 ? "out" : v.stock <= 5 ? "low" : "ok";
  const img = p.images[photo];
  const onMove = (e: React.MouseEvent) => {
    const r = frame.current!.getBoundingClientRect();
    const el = frame.current!.querySelector("img");
    if (el) el.style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
  };
  return (
    <div className="s-wrap pdx">
      <nav className="s-crumbs" aria-label="Breadcrumb">
        <Link href={back.href}><Icon id="store" size={14} />{back.label}</Link><span className="s-crumbs__sep" aria-hidden="true">›</span>
        {p.category ? <><Link href={`/shop?cat=${p.category}`}>{p.categoryLabel}</Link><span className="s-crumbs__sep" aria-hidden="true">›</span></> : <><span>{p.categoryLabel}</span><span className="s-crumbs__sep" aria-hidden="true">›</span></>}
        <span aria-current="page">{p.name}</span>
      </nav>

      <div className="s-pd">
        <div className="s-pd__media" data-rail={n > 1}>
          <div ref={frame} className="s-frame" style={{ ["--tint" as string]: p.tint }} data-zoom={zoom} tabIndex={n > 1 ? 0 : undefined} onKeyDown={onKeyPhoto}
            aria-label={n > 1 ? `Photo ${photo + 1} of ${n}. Use the arrow keys for more.` : undefined}
            onMouseEnter={() => setZoom(true)} onMouseLeave={() => setZoom(false)} onMouseMove={onMove}
            onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
            onTouchEnd={(e) => { const s = touch.current; touch.current = null; if (s === null || n < 2) return; const d = e.changedTouches[0].clientX - s; if (Math.abs(d) > 40) go(d < 0 ? 1 : -1); }}>
            <div className="pv-shot" key={photo}><ProductImg p={p} base={img} sizes="(max-width: 900px) 100vw, 55vw" priority /></div>
            <span className="s-frame__no">No. {p.no}</span>
            {img && <span className="s-frame__hint" aria-hidden="true">Hover to zoom</span>}
            {n > 1 && (
              <>
                <button type="button" className="pv-nav pv-nav--prev" onClick={(e) => { e.stopPropagation(); go(-1); }} aria-label="Previous photo"><Icon id="arrowLeft" size={18} /></button>
                <button type="button" className="pv-nav pv-nav--next" onClick={(e) => { e.stopPropagation(); go(1); }} aria-label="Next photo"><Icon id="arrowLeft" size={18} /></button>
                <span className="pv-dots" aria-hidden="true">{p.images.map((_, i) => <i key={i} data-on={i === photo} />)}</span>
              </>
            )}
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

        <div className="pv-info">
          <p className="pv-seller"><span className="pv-seller__av" aria-hidden="true">{(supplier ?? "G").slice(0, 1).toUpperCase()}</span>{supplier ? <>Supplied by <b>{supplier}</b></> : <b>{p.categoryLabel}</b>}</p>
          <h1>{p.name}</h1>
          {reviews && reviews.count > 0 && <a className="rs-line" href="#reviews"><Stars value={reviews.average} /> <b>{reviews.average.toFixed(1)}</b> <span>({reviews.count} review{reviews.count === 1 ? "" : "s"})</span></a>}
          <p className="s-pd__blurb">{p.blurb}</p>

          <div className="pv-box">
          <div className="s-price">
            <b key={v.id} className="pv-amt">{rs(v.price)}</b>
            <span className="s-stock" data-level={level}>{level === "out" ? "Sold out" : level === "low" ? `Only ${v.stock} left` : `In stock · ${v.stock}`}</span>
          </div>
          {level === "low" && <div className="pv-low" aria-hidden="true"><i style={{ ["--w" as string]: `${Math.max(8, (v.stock / 5) * 100)}%` }} /></div>}
          <p className="s-buy__note">Suggested selling price. Customers can&apos;t open this page: they buy from your shop link.</p>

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

          </div>

          <ul className="s-facts">
            <li><Icon id="truck" size={20} /><span>Dispatch<b>{days(p.dispatchDays) ?? "Ask us"}</b></span></li>
            <li><Icon id="shield" size={20} /><span>Warranty<b>{p.warranty ?? "No warranty"}</b></span></li>
            <li><Icon id="wallet" size={20} /><span>Payment<b>Cash on delivery</b></span></li>
          </ul>

          <ResellerTools p={p} v={v} reseller={reseller} add={addToShop} />

          {(p.details.length > 0 || p.returnPolicy) && (
            <section className="pv-hl" aria-labelledby="hl-title">
              <h2 id="hl-title"><Icon id="sparkle" size={18} /> Highlights</h2>
              {p.details.length > 0 && <ul>
                {p.details.map((d, i) => <li key={`${i}-${d}`}><span aria-hidden="true"><Icon id="check" size={14} /></span>{d}</li>)}
              </ul>}
              {p.returnPolicy && <p className="pv-hl__ret"><Icon id="shield" size={16} /><span><b>Returns</b>{p.returnPolicy}</span></p>}
            </section>
          )}
        </div>
      </div>

      {reviews && <ProductReviews r={reviews} />}

      {related.length > 0 && (
        <section className="s-section">
          <div className="s-section__head">
            <h2>You may also like</h2>
            <Link className="s-btn s-btn--line s-btn--sm" href={`/shop?cat=${p.category}`}>{`More in ${p.categoryLabel}`}</Link>
          </div>
          <div className="s-grid s-grid--4">
            {related.map((x) => <ProductCard key={x.id} p={x} />)}
          </div>
        </section>
      )}
    </div>
  );
}
