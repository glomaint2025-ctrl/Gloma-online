"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import ListingDialog, { type DialogProduct } from "./ListingDialog";
import ShareTiles from "./ShareTiles";
import { AskGloma } from "@/components/chat/AskGloma";
import { ProductImg } from "@/components/store/ProductCard";
import ProductReviews from "@/components/store/ProductReviews";
import { Icon } from "@/components/ui/Icons";
import type { ResellerShare } from "@/server/marketplace/viewer";
import type { ReviewSummary } from "@/server/reviews/service";
import { ORIGINS } from "@/store/data";
import { rs, type StoreItem } from "@/store/item";

const round = (n: number) => Math.round(n * 100) / 100;

/** One catalogue product as a reseller sees it: try a price, see what each sale earns, then add it to the shop or share it. */
export default function SellerProduct({ p, related, reviews, reseller, shop, sell }: {
  p: StoreItem; related: StoreItem[]; reviews: ReviewSummary; reseller: ResellerShare | null;
  shop: { id: string; handle: string } | null; sell: DialogProduct | null;
}) {
  const [vid, setVid] = useState((p.variants.find((v) => v.stock > 0) ?? p.variants[0]).id);
  const v = p.variants.find((x) => x.id === vid) ?? p.variants[0];
  const cost = sell?.variants.find((x) => x.id === v.id);
  const [tried, setTried] = useState<Record<string, number>>({});
  const [sales, setSales] = useState(10);
  const price = tried[v.id] ?? v.price;
  const earn = cost ? round(price - cost.smart) : null;
  const low = cost ? Math.ceil(cost.lowest / 10) * 10 : 0;
  const high = Math.max(low + 100, Math.ceil((v.price * 1.8) / 50) * 50);
  const link = reseller?.link ?? null;

  const [photo, setPhoto] = useState(0);
  const [zoom, setZoom] = useState(false);
  const touch = useRef<number | null>(null);
  const n = p.images.length;
  const go = (d: number) => setPhoto((i) => (i + d + n) % n);
  const origin = p.origin ? ORIGINS[p.origin].label : null;

  const add = (cls: string) => shop && reseller && sell && cost && !link
    ? <ListingDialog mode="add" shopId={shop.id} handle={shop.handle} product={sell} tried={tried} label="Add to my shop" className={cls} /> : null;

  return (
    <div className="rh-pd">
      <Link className="rh-back" href="/shop"><Icon id="arrowLeft" size={17} /> Find products</Link>
      <div className="rh-pd__top">
        <div className="rh-pd__ph" data-zoom={zoom || undefined} tabIndex={n > 1 ? 0 : undefined} role="group" aria-label={n > 1 ? `Photo ${photo + 1} of ${n}. Use the arrow keys for more.` : "Photo"}
          onKeyDown={(e) => { if (n > 1 && e.key === "ArrowRight") go(1); if (n > 1 && e.key === "ArrowLeft") go(-1); }}
          onMouseEnter={() => setZoom(true)} onMouseLeave={() => setZoom(false)}
          onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(), el = e.currentTarget.querySelector("img"); if (el) el.style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`; }}
          onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
          onTouchEnd={(e) => { const s = touch.current; touch.current = null; if (s === null || n < 2) return; const d = e.changedTouches[0].clientX - s; if (Math.abs(d) > 40) go(d < 0 ? 1 : -1); }}>
          <ProductImg key={photo} p={p} base={p.images[photo]} sizes="(max-width: 860px) 100vw, 50vw" priority />
          {n > 1 && (
            <div className="rh-pd__th" role="group" aria-label="Photos">
              {p.images.map((im, i) => <button key={im.base} type="button" aria-pressed={i === photo} onClick={() => setPhoto(i)} aria-label={`Photo ${i + 1} of ${n}`}><img src={`${im.base}-sm.webp`} alt="" width={62} height={62} loading="lazy" /></button>)}
            </div>
          )}
        </div>

        <div className="rh-pd__side">
          <section className="rh-card">
            <h1>{p.name}</h1>
            <p className="rh-pd__blurb">{p.blurb}</p>
            {p.variants.length > 1 && (
              <div className="rh-pd__opts" role="group" aria-label="Option">
                {p.variants.map((x) => <button key={x.id} type="button" aria-pressed={x.id === v.id} onClick={() => setVid(x.id)}>{x.label}{x.stock <= 0 && <small>sold out</small>}</button>)}
              </div>
            )}
            {shop && <AskGloma product={{ id: p.id, name: p.name, photo: p.images[0] ? `${p.images[0].base}-sm.webp` : null }} />}
          </section>
          <section className="rh-pd__earn" aria-label="Your earnings">
            {cost && earn !== null ? (
              <>
                <p>You earn on each sale</p>
                <p className="rh-num" aria-live="polite" data-loss={earn < 0 || undefined}>{earn < 0 ? `−${rs(-earn)}` : rs(earn)}</p>
                <div className="rh-pd__two"><span>You pay<b>{rs(cost.smart)}</b></span><span>Customer pays<b>{rs(price)}</b></span></div>
                <input className="rh-range" type="range" min={low} max={high} step={10} value={Math.min(high, Math.max(low, price))} onChange={(e) => setTried((t) => ({ ...t, [v.id]: Number(e.target.value) }))} aria-label="Slide to change your price" aria-valuetext={rs(price)} />
                <div className="rh-pd__if"><span>If you sell</span>{[5, 10, 25].map((k) => <button key={k} type="button" aria-pressed={k === sales} onClick={() => setSales(k)}>{k}</button>)}<output>{earn < 0 ? `−${rs(round(-earn * sales))}` : rs(round(earn * sales))}</output></div>
              </>
            ) : <p>This option has no company price yet, so it can&apos;t be sold for now.</p>}
            {link ? <p className="rh-pd__in"><Icon id="check" size={17} /> <span>In your shop at {rs(link.priceCents / 100)}</span> <Link href="/seller/products">Change price</Link></p>
              : add("rh-btn rh-btn--ink") ?? (!reseller && <p>You can add products once your shop is approved.</p>)}
            {cost && <small>Before delivery and other fees.</small>}
          </section>
        </div>
      </div>

      {link && (
        <section className="rh-card rh-pd__share" aria-labelledby="pd-share">
          <div><h2 id="pd-share">Share and sell</h2><p>Orders from this link are yours.</p></div>
          <ShareTiles url={link.url} text={`${p.name}: ${rs(link.priceCents / 100)}`} label="Product link in your shop" />
        </section>
      )}

      <dl className="rh-pd__facts">
        <div><dt>Delivery charge</dt><dd>{p.delivery === null ? "Standard" : p.delivery === 0 ? "Free" : rs(p.delivery)}</dd></div>
        <div><dt>Warranty</dt><dd>{p.warranty ?? "No warranty"}</dd></div>
        <div><dt>In stock</dt><dd data-low={v.stock <= 5 || undefined}>{v.stock > 0 ? v.stock : "Sold out"}</dd></div>
        <div><dt>Payment</dt><dd>Cash on delivery</dd></div>
      </dl>

      {(p.details.length > 0 || p.returnPolicy || origin || p.brand) && (
        <section className="rh-card" aria-labelledby="pd-tell">
          <header><h2 id="pd-tell">What to tell customers</h2></header>
          <ul className="rh-pd__tell">
            {p.details.map((d, i) => <li key={`${i}-${d}`}>{d}</li>)}
            {p.brand && <li><span>Brand</span>: {p.brand}</li>}
            {origin && <li>{origin}</li>}
            {p.returnPolicy && <li><b>Returns</b> <span>{p.returnPolicy}</span></li>}
          </ul>
        </section>
      )}

      {reviews.count > 0 && <ProductReviews r={reviews} />}

      {related.length > 0 && (
        <section className="rh-pd__more" aria-labelledby="pd-more">
          <header><h2 id="pd-more">Sell these too</h2><Link className="rh-more" href={`/shop?cat=${p.category}`}>{`More in ${p.categoryLabel}`}</Link></header>
          <ul>
            {related.slice(0, 4).map((x) => (
              <li key={x.id}><Link href={x.href}><span><ProductImg p={x} sizes="(max-width: 860px) 50vw, 25vw" /></span><b>{x.name}</b>{x.smart !== undefined ? <small className="rh-earn">You earn {rs(round(x.price - x.smart))}</small> : <small>{rs(x.price)}</small>}</Link></li>
            ))}
          </ul>
        </section>
      )}

      {!link && cost && reseller && <div className="rh-pd__bar"><span>You earn<b>{earn !== null && (earn < 0 ? `−${rs(-earn)}` : rs(earn))}</b></span>{add("rh-btn rh-btn--ink")}</div>}
    </div>
  );
}
