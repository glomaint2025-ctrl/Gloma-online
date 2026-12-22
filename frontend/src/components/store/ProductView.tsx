"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import ProductCard, { ProductImg, lineFor } from "./ProductCard";
import { ArrowRight, Icon } from "@/components/ui/Icons";
import ShareButton from "./ShareButton";
import ShareTiles from "@/components/seller/ShareTiles";
import type { ResellerShare } from "@/server/marketplace/viewer";
import { ORIGINS } from "@/store/data";
import { marginPct, rs, type StoreItem } from "@/store/item";
import { lineKey, useStore } from "@/store/state";
import Stars from "./Stars";
import ProductReviews from "./ProductReviews";
import type { ReviewSummary } from "@/server/reviews/service";

const fmt = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const span = (a: Date, b: Date) => a.getMonth() === b.getMonth()
  ? `${a.getDate()}–${b.getDate()} ${b.toLocaleDateString("en-GB", { month: "short" })}`
  : `${a.getDate()} ${a.toLocaleDateString("en-GB", { month: "short" })} – ${b.getDate()} ${b.toLocaleDateString("en-GB", { month: "short" })}`;
const addWorking = (from: Date, n: number) => { const d = new Date(from); let left = n; while (left > 0) { d.setDate(d.getDate() + 1); if (d.getDay() !== 0) left--; } return d; };

/** When it ships and roughly when it arrives: dispatch days plus 1–3 working days with the courier (Sundays skipped). */
function Timeline({ dispatch }: { dispatch: number | null }) {
  const now = new Date();
  const out = addWorking(now, dispatch ?? 2);
  const from = addWorking(out, 1), to = addWorking(out, 3);
  const steps = [
    { ic: "bag", t: "Order", d: "Today" },
    { ic: "box", t: "Dispatched", d: dispatch === 0 ? "Today" : fmt(out) },
    { ic: "home", t: "At your door", d: span(from, to) },
  ];
  return (
    <ol className="pv-tl" aria-label="Estimated delivery" suppressHydrationWarning>
      {steps.map((s) => <li key={s.t}><span className="pv-tl__ic"><Icon id={s.ic} size={16} /></span><b>{s.t}</b><small suppressHydrationWarning>{s.d}</small></li>)}
    </ol>
  );
}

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
  const { add, setDrawer, seller, canSeeSmart, smartOf, wantSmart } = useStore();
  useEffect(() => { if (seller) wantSmart(p.variants.map((x) => x.id)); }, [seller, p.variants, wantSmart]);
  const router = useRouter();
  const firstInStock = p.variants.find((v) => v.stock > 0) ?? p.variants[0];
  const [vid, setVid] = useState(firstInStock.id);
  const v = p.variants.find((x) => x.id === vid) ?? firstInStock;
  const [qty, setQty] = useState(1);
  const [photo, setPhoto] = useState(0);
  const [added, setAdded] = useState(false);
  const [zoom, setZoom] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const buyRow = useRef<HTMLDivElement>(null);
  const [dock, setDock] = useState(false);
  const [bump, setBump] = useState(0);
  const touch = useRef<number | null>(null);
  useEffect(() => setQty((n) => Math.max(1, Math.min(n, v.stock || 1))), [v]);
  // On phones a small buy bar sticks to the bottom once the main buttons scroll out of view.
  useEffect(() => {
    let raf = 0;
    const check = () => { raf = 0; const el = buyRow.current; if (el) setDock(el.getBoundingClientRect().bottom < 0); };
    const on = () => { if (!raf) raf = requestAnimationFrame(check); };
    window.addEventListener("scroll", on, { passive: true });
    check();
    return () => { window.removeEventListener("scroll", on); if (raf) cancelAnimationFrame(raf); };
  }, []);
  const n = p.images.length;
  const go = (d: number) => setPhoto((i) => (i + d + n) % n);
  const onKeyPhoto = (e: React.KeyboardEvent) => { if (n > 1 && e.key === "ArrowRight") go(1); if (n > 1 && e.key === "ArrowLeft") go(-1); };

  // Seller calculator: from the Smart Price up to twice the suggested price.
  const smart = v.smart ?? smartOf[v.id];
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
    if (go) return router.push(`/checkout?item=${encodeURIComponent(lineKey(lineFor(p, v)))}`); // "Order now": this product only
    setAdded(true); setBump((b) => b + 1); setDrawer(true); window.setTimeout(() => setAdded(false), 1600);
  };

  return (
    <div className="s-wrap pdx">
      <nav className="s-crumbs" aria-label="Breadcrumb">
        <Link href={back.href}><Icon id="store" size={14} />{back.label}</Link><span className="s-crumbs__sep" aria-hidden="true">›</span>
        {!p.shop && p.category ? <><Link href={`/shop?cat=${p.category}`}>{p.categoryLabel}</Link><span className="s-crumbs__sep" aria-hidden="true">›</span></> : <><span>{p.categoryLabel}</span><span className="s-crumbs__sep" aria-hidden="true">›</span></>}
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
          <p className="pv-seller"><span className="pv-seller__av" aria-hidden="true">{(p.shop?.name ?? supplier ?? "G").slice(0, 1).toUpperCase()}</span>{p.shop ? <>Sold by <b>{p.shop.name}</b></> : supplier ? <>Supplied by <b>{supplier}</b></> : <b>{p.categoryLabel}</b>}</p>
          <h1>{p.name}</h1>
          {reviews && reviews.count > 0 && <a className="rs-line" href="#reviews"><Stars value={reviews.average} /> <b>{reviews.average.toFixed(1)}</b> <span>({reviews.count} review{reviews.count === 1 ? "" : "s"})</span></a>}
          <p className="s-pd__blurb">{p.blurb}</p>

          <div className="pv-box">
          <div className="s-price">
            <b key={v.id} className="pv-amt">{rs(v.price)}</b>
            <span className="s-stock" data-level={level}>{level === "out" ? "Sold out" : level === "low" ? `Only ${v.stock} left` : `In stock · ${v.stock}`}</span>
            {p.shop && <ShareButton title={p.name} text={`${p.name}: ${rs(v.price)}`} />}
          </div>
          {level === "low" && <div className="pv-low" aria-hidden="true"><i style={{ ["--w" as string]: `${Math.max(8, (v.stock / 5) * 100)}%` }} /></div>}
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

          {p.shop && <><div className="s-buy" ref={buyRow}>
            <div className="s-qty">
              <button type="button" onClick={() => setQty((n) => Math.max(1, n - 1))} aria-label="One less"><Icon id="minus" size={17} /></button>
              <output aria-live="polite" aria-label="Quantity">{qty}</output>
              <button type="button" onClick={() => setQty((n) => Math.min(Math.max(1, v.stock), 20, n + 1))} aria-label="One more"><Icon id="plus" size={16} /></button>
            </div>
            <button className="s-btn s-btn--ink pv-add" data-added={added} type="button" disabled={v.stock <= 0} onClick={() => buy(false)}>
              <span key={bump} className="pv-add__ic"><Icon id={added ? "check" : "bag"} size={18} /></span> {v.stock <= 0 ? "Sold out" : added ? "Added to cart" : "Add to cart"}
            </button>
            <button className="s-btn s-btn--blue pv-now" type="button" disabled={v.stock <= 0} onClick={() => buy(true)}>Buy now <ArrowRight size={17} /></button>
          </div>
          <ul className="pv-trust">
            <li><span><Icon id="user" size={16} /></span>No account needed</li>
            <li><span><Icon id="wallet" size={16} /></span>Pay cash on arrival</li>
            <li><span><Icon id="truck" size={16} /></span>Track to your door</li>
          </ul></>}
          {p.shop && v.stock > 0 && <Timeline dispatch={p.dispatchDays} />}
          </div>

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
            <h2>{p.shop ? `More from ${p.shop.name}` : "You may also like"}</h2>
            <Link className="s-btn s-btn--line s-btn--sm" href={p.shop ? `/s/${p.shop.handle}` : `/shop?cat=${p.category}`}>{p.shop ? "Whole shop" : `More in ${p.categoryLabel}`}</Link>
          </div>
          <div className="s-grid s-grid--4">
            {related.map((x) => <ProductCard key={x.id} p={x} />)}
          </div>
        </section>
      )}
      {p.shop && v.stock > 0 && (
        <div className="pv-dock" data-show={dock} aria-hidden={!dock}>
          {img && <img src={`${img.base}-sm.webp`} alt="" width={44} height={44} />}
          <div><b>{p.name}</b><span>{rs(v.price)}{qty > 1 ? ` × ${qty}` : ""}</span></div>
          <button className="s-btn s-btn--ink s-btn--sm" type="button" tabIndex={dock ? 0 : -1} onClick={() => buy(false)}><Icon id={added ? "check" : "bag"} size={16} /> {added ? "Added" : "Add"}</button>
          <button className="s-btn s-btn--blue s-btn--sm" type="button" tabIndex={dock ? 0 : -1} onClick={() => buy(true)}>Buy now</button>
        </div>
      )}
    </div>
  );
}
