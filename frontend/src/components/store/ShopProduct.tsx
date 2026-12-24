"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Icon } from "@/components/ui/Icons";
import { at, clamp, useScrub, type Frame } from "@/components/motion/scrub";
import type { ResellerShare } from "@/server/marketplace/viewer";
import type { ReviewSummary } from "@/server/reviews/service";
import { ORIGINS } from "@/store/data";
import { rs, type StoreItem } from "@/store/item";
import { lineKey, useStore } from "@/store/state";
import ProductCard, { ProductImg, lineFor } from "./ProductCard";
import ProductReviews from "./ProductReviews";
import ResellerTools from "./ResellerTools";
import ShareButton from "./ShareButton";
import Stars from "./Stars";

const short = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const span = (a: Date, b: Date) => (a.getMonth() === b.getMonth() ? `${a.getDate()}–${short(b)}` : `${short(a)} – ${short(b)}`);
const addWorking = (from: Date, n: number) => { const d = new Date(from); let left = n; while (left > 0) { d.setDate(d.getDate() + 1); if (d.getDay() !== 0) left--; } return d; };

/** The parcel's road: x and y of its start, top and end, as a share of the screen. */
const RX = [0.14, 0.48, 0.84], RY = [0.78, 0.56, 0.7];
const curve = (q: number[], t: number) => (1 - t) ** 2 * q[0] + 2 * t * (1 - t) * (2 * q[1] - (q[0] + q[2]) / 2) + t * t * q[2];
const path = (to: number) => { let d = "M"; for (let i = 0; i <= 40; i++) d += `${i ? "L" : ""}${(curve(RX, (i / 40) * to) * 1000).toFixed(1)} ${(curve(RY, (i / 40) * to) * 600).toFixed(1)}`; return d; };

function drawRoad(root: HTMLElement, { p, W, H }: Frame) {
  const go = at(p, [[0.04, 0], [0.42, 0.5], [0.52, 0.5], [0.9, 1]]); // a short stop halfway, where it is dispatched
  root.querySelector<HTMLElement>('[data-s="parcel"]')!.style.transform = `translate(${curve(RX, go) * W}px, ${curve(RY, go) * H}px)`;
  root.querySelector('[data-s="done"]')!.setAttribute("d", path(clamp(go, 0.001)));
  root.querySelectorAll("li").forEach((e, i) => e.toggleAttribute("data-on", go >= i * 0.5 - 0.02));
}

/** When it ships and roughly when it arrives: dispatch days plus 1–3 working days with the courier (Sundays skipped). */
function Road({ dispatch }: { dispatch: number | null }) {
  const ref = useRef<HTMLElement>(null);
  useScrub(ref, drawRoad);
  const now = new Date();
  const out = addWorking(now, dispatch ?? 2);
  const steps = [["Order", "Today"], ["Dispatched", dispatch === 0 ? "Today" : short(out)], ["At your door", span(addWorking(out, 1), addWorking(out, 3))]];
  return (
    <section ref={ref} className="shp-road" aria-labelledby="road-h">
      <div className="shp-road__pin">
        <h2 id="road-h">From our shelf to your door</h2>
        <svg viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true"><path d={path(1)} /><path data-s="done" d="" /></svg>
        <ol aria-label="Estimated delivery">
          {steps.map(([t, d], i) => <li key={t} style={{ "--x": RX[i], "--y": RY[i] } as React.CSSProperties}><b>{t}</b><span suppressHydrationWarning>{d}</span></li>)}
        </ol>
        <i className="shp-parcel" data-s="parcel" aria-hidden="true"><i /></i>
      </div>
    </section>
  );
}

/**
 * One product in a reseller's shop (/s/[handle]/[slug]): the page customers open from a shared link. Photos under a light
 * with everything needed to order on the first screen, then cards that stack, the parcel's road, reviews and more products.
 */
export default function ShopProduct({ p, shop, related, reseller, reviews }: {
  p: StoreItem; shop: { handle: string; name: string }; related: StoreItem[]; reseller: ResellerShare | null; reviews: ReviewSummary;
}) {
  const { add, setDrawer } = useStore();
  const router = useRouter();
  const firstInStock = p.variants.find((v) => v.stock > 0) ?? p.variants[0];
  const [vid, setVid] = useState(firstInStock.id);
  const v = p.variants.find((x) => x.id === vid) ?? firstInStock;
  const [qty, setQty] = useState(1);
  useEffect(() => setQty((n) => Math.max(1, Math.min(n, v.stock || 1))), [v]);
  const [added, setAdded] = useState(false);
  const buy = (now: boolean) => {
    add(lineFor(p, v), qty);
    if (now) return router.push(`/checkout?item=${encodeURIComponent(lineKey(lineFor(p, v)))}`); // "Buy now": this product only
    setAdded(true); setDrawer(true); window.setTimeout(() => setAdded(false), 1600);
  };

  const [photo, setPhoto] = useState(0);
  const n = p.images.length;
  const go = (d: number) => setPhoto((i) => (i + d + n) % n);
  const touch = useRef<number | null>(null);

  // On phones a small buy bar sticks to the bottom once the main buttons scroll out of view.
  const buyRow = useRef<HTMLDivElement>(null);
  const [dock, setDock] = useState(false);
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => setDock(!e.isIntersecting && e.boundingClientRect.top < 0));
    if (buyRow.current) o.observe(buyRow.current);
    return () => o.disconnect();
  }, []);

  // Each card's height, so that one taller than the screen sticks by its bottom edge and can be read to the end.
  const cards = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const o = new ResizeObserver((l) => l.forEach((e) => (e.target as HTMLElement).style.setProperty("--h", `${(e.target as HTMLElement).offsetHeight}px`)));
    cards.current?.querySelectorAll(".shp-card").forEach((e) => o.observe(e));
    return () => o.disconnect();
  }, []);

  const level = v.stock <= 0 ? "out" : v.stock <= 5 ? "low" : "ok";
  const second = p.images[1];
  const facts = [
    ["Delivery", p.delivery === null ? null : p.delivery === 0 ? "Free" : rs(p.delivery)],
    ["Warranty", p.warranty ?? "No warranty"], ["Returns", p.returnPolicy], ["Brand", p.brand],
    ["Origin", p.origin && ORIGINS[p.origin].label], ["Category", p.categoryLabel],
  ].filter((f) => f[1]);

  return (
    <div className="shp">
      <section className="shp-hero">
        <div className="shp-stage" data-many={n > 1} role="group" aria-label="Photos"
          onKeyDown={(e) => { if (n > 1 && e.key === "ArrowRight") go(1); if (n > 1 && e.key === "ArrowLeft") go(-1); }}
          onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
          onTouchEnd={(e) => { const s = touch.current; touch.current = null; if (s === null || n < 2) return; const d = e.changedTouches[0].clientX - s; if (Math.abs(d) > 40) go(d < 0 ? 1 : -1); }}>
          {n === 0 && <div className="shp-shot"><ProductImg p={p} sizes="(max-width: 700px) 94vw, 40vw" /></div>}
          {p.images.map((im, i) => {
            const right = (i - photo + n) % n, d = right > n / 2 ? right - n : right; // the shorter way round
            return (
              <button key={im.base} type="button" className="shp-shot" data-far={Math.abs(d) > 1} tabIndex={d ? -1 : 0} style={{ "--turn": clamp(d, -2, 2), "--away": Math.min(2, Math.abs(d)) } as React.CSSProperties}
                aria-label={`Photo ${i + 1} of ${n}`} aria-current={d === 0} onClick={() => (d ? setPhoto(i) : n > 1 && go(1))}>
                <ProductImg p={p} base={im} sizes="(max-width: 700px) 94vw, 40vw" priority={i === 0} />
              </button>
            );
          })}
          {n > 1 && <span className="shp-dots" aria-hidden="true">{p.images.map((im, i) => <i key={im.base} data-on={i === photo} />)}</span>}
        </div>

        <div className="shp-info">
          <p className="shp-shop"><Link href={`/s/${shop.handle}`}><Icon id="store" size={16} /> {shop.name}</Link><ShareButton title={p.name} /></p>
          <h1>{p.name}</h1>
          {reviews.count > 0 && <a className="shp-rate" href="#reviews"><Stars value={reviews.average} /> <b>{reviews.average.toFixed(1)}</b> <span>({reviews.count} review{reviews.count === 1 ? "" : "s"})</span></a>}
          {p.blurb && <p className="shp-blurb">{p.blurb}</p>}
          <div className="shp-price">
            <b key={v.id}>{rs(v.price)}</b>
            <span data-level={level}>{level === "out" ? "Sold out" : level === "low" ? `Only ${v.stock} left` : `In stock · ${v.stock}`}</span>
          </div>
          {p.variants.length > 1 && (
            <fieldset className="shp-opts">
              <legend>Option</legend>
              {p.variants.map((x) => (
                <label key={x.id} data-off={x.stock <= 0}>
                  <input type="radio" name="variant" value={x.id} checked={x.id === v.id} onChange={() => setVid(x.id)} />
                  <span>{x.label}{x.stock <= 0 ? <small>Sold out</small> : x.price !== v.price && <small>{rs(x.price)}</small>}</span>
                </label>
              ))}
            </fieldset>
          )}
          <div className="shp-buy" ref={buyRow}>
            <div className="shp-qty">
              <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="One less"><Icon id="minus" size={17} /></button>
              <output aria-live="polite" aria-label="Quantity">{qty}</output>
              <button type="button" onClick={() => setQty((q) => Math.min(Math.max(1, v.stock), 20, q + 1))} aria-label="One more"><Icon id="plus" size={16} /></button>
            </div>
            <button type="button" className="shp-btn shp-btn--gold" disabled={v.stock <= 0} onClick={() => buy(true)}>{v.stock <= 0 ? "Sold out" : <>Buy now <ArrowRight size={18} /></>}</button>
            {v.stock > 0 && <button type="button" className="shp-btn" onClick={() => buy(false)}><Icon id={added ? "check" : "bag"} size={18} /> {added ? "Added to cart" : "Add to cart"}</button>}
          </div>
          <p className="shp-note">{qty > 1 && <b>Total for {qty}: {rs(v.price * qty)}</b>}<span>Pay cash when it arrives. No account needed.</span></p>
        </div>
      </section>

      <div className="shp-light">
        <div className="s-wrap shp-tools"><ResellerTools p={p} v={v} reseller={reseller} /></div>
        <div className="s-wrap shp-cards" ref={cards}>
          {(p.details.length > 0 || p.blurb) && (
            <section className="shp-card" data-pic={!!second} aria-labelledby="hl-h">
              <div>
                <h2 id="hl-h">Highlights</h2>
                {p.blurb && <p>{p.blurb}</p>}
                {p.details.length > 0 && <ul>{p.details.map((d, i) => <li key={`${i}-${d}`}><Icon id="check" size={17} />{d}</li>)}</ul>}
              </div>
              {second && <img src={`${second.base}.webp`} alt="" width={second.w} height={second.h} loading="lazy" decoding="async" />}
            </section>
          )}
          <section className="shp-card" aria-labelledby="gk-h">
            <h2 id="gk-h">Good to know</h2>
            <dl>{facts.map(([k, x]) => <div key={k}><dt>{k}</dt><dd>{x}</dd></div>)}</dl>
          </section>
          <section className="shp-card" aria-labelledby="pay-h">
            <div><h2 id="pay-h">Nothing to pay now</h2><p>Pay the courier in cash when your parcel arrives.</p></div>
            <strong aria-hidden="true">Rs 0</strong>
          </section>
        </div>
      </div>

      {v.stock > 0 && <Road dispatch={p.dispatchDays} />}

      <div className="shp-light">
        <div className="s-wrap">
          <ProductReviews r={reviews} />
          {related.length > 0 && (
            <section className="s-section">
              <div className="s-section__head">
                <h2>More from {shop.name}</h2>
                <Link className="s-btn s-btn--line s-btn--sm" href={`/s/${shop.handle}`}>Whole shop</Link>
              </div>
              <div className="s-grid s-grid--4">{related.map((x) => <ProductCard key={x.id} p={x} />)}</div>
            </section>
          )}
        </div>
      </div>

      {v.stock > 0 && (
        <div className="pv-dock" data-show={dock} aria-hidden={!dock}>
          {p.images[photo] && <img src={`${p.images[photo].base}-sm.webp`} alt="" width={44} height={44} />}
          <div><b>{p.name}</b><span>{rs(v.price)}{qty > 1 ? ` × ${qty}` : ""}</span></div>
          <button className="s-btn s-btn--blue s-btn--sm" type="button" tabIndex={dock ? 0 : -1} onClick={() => buy(true)}>Buy now</button>
        </div>
      )}
    </div>
  );
}
