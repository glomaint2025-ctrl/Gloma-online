"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { flyToCart } from "./fly";
import { Icon } from "@/components/ui/Icons";
import { ORIGINS } from "@/store/data";
import { rs, type StoreItem } from "@/store/item";
import { useStore, type NewLine } from "@/store/state";

export function ProductImg({ p, sizes, className, priority, base }: { p: StoreItem; sizes: string; className?: string; priority?: boolean; base?: { base: string; w: number; h: number } }) {
  const img = base?.base ?? p.img;
  const w = base?.w ?? 600, h = base ? base.h : Math.round(600 / p.ratio);
  if (!img) return <span className={`${className ?? ""} s-noimg`} role="img" aria-label={`${p.name} (no photo yet)`} />;
  return (
    <img
      className={className}
      src={`${img}-sm.webp`}
      srcSet={`${img}-sm.webp 600w, ${img}.webp 1200w`}
      sizes={sizes}
      alt={p.name}
      width={base ? w : 600}
      height={base ? h : Math.round(600 / p.ratio)}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      fetchPriority={priority ? "high" : undefined}
    />
  );
}

/** What goes into the cart for one variant of an item. */
export function lineFor(p: StoreItem, v: StoreItem["variants"][number]): NewLine {
  return {
    variantId: v.id, productId: p.id, name: p.name, option: p.variants.length > 1 ? v.label : "", price: v.price,
    img: p.img ? `${p.img}-sm.webp` : "", tint: p.tint, href: p.href, shop: p.shop?.handle ?? null, max: v.stock,
  };
}

/**
 * A product in a grid: photo, name, selling price (with the original struck through), a note when little stock is left,
 * and one clear button. Signed-in resellers also see the company price and their profit at this price; shoppers never do.
 * In Gloma Online's own catalogue nothing can be bought: the button opens the product, where a reseller adds it to their shop.
 * `tile` is the shop page's look: the price and a Buy button side by side. Buy puts it in the cart, its photo flies there, and the cart opens.
 * `wide` is accepted for older callers and ignored: every card has the same layout.
 */
export default function ProductCard({ p, priority = false, tile = false, featured = false }: { p: StoreItem; wide?: boolean; priority?: boolean; tile?: boolean; featured?: boolean }) {
  const { add, setDrawer, seller, smartOf, wantSmart } = useStore();
  const [done, setDone] = useState(false);
  // On a public shop page the company price isn't in the page: the Reseller view asks for it.
  const lead = p.variants.reduce((a, v) => (v.price < a.price ? v : a), p.variants[0]);
  const smart = p.smart ?? (lead ? smartOf[lead.id] : undefined);
  useEffect(() => { if (seller && p.smart === undefined) wantSmart(p.variants.map((v) => v.id)); }, [seller, p.smart, p.variants, wantSmart]);
  const inStock = p.variants.filter((v) => v.stock > 0);
  const single = p.variants.length === 1;
  const origin = p.origin ? ORIGINS[p.origin].si ?? ORIGINS[p.origin].label : p.categoryLabel;
  const off = p.original !== undefined && p.original > p.price ? Math.floor((1 - p.price / p.original) * 100) : 0;

  const onAdd = () => {
    add(lineFor(p, inStock[0]));
    setDone(true);
    window.setTimeout(() => setDone(false), 1400);
  };

  return (
    <article className={tile ? "pc2 pc2--tile" : "pc2"} data-out={inStock.length === 0}>
      <div className="pc2__img">
        <ProductImg p={p} sizes={tile ? "(max-width: 900px) 90vw, 45vw" : "(max-width: 900px) 50vw, 25vw"} priority={priority} />
        {p.images[1] && <img className="pc2__alt" src={`${p.images[1].base}-sm.webp`} alt="" width={p.images[1].w} height={p.images[1].h} loading="lazy" decoding="async" />}
        {inStock.length === 0 ? <span className="pc2__tag">Sold out</span>
          : off > 0 ? <span className="pc2__tag pc2__tag--off">Save {off}%</span>
          : p.stock <= 5 && <span className="pc2__tag">Only {p.stock} left</span>}
        {featured && inStock.length > 0 && off === 0 && p.stock > 5 && <span className="pc2__tag">Featured</span>}
      </div>
      <div className="pc2__body">
        <p className="pc2__meta" lang={p.origin && ORIGINS[p.origin].si ? "si" : undefined}>{origin}</p>
        <h3><Link href={p.href}>{p.name}</Link></h3>
        <p className="pc2__price">
          {!p.shop && <small>Suggested price</small>}
          <b>{!single && <small>From </small>}{rs(p.price)}</b>
          {p.original !== undefined && <s><span className="sr-only">Was </span>{rs(p.original)}</s>}
        </p>
        {p.warranty && <p className="pc2__war"><Icon id="shield" size={15} /> {/warranty/i.test(p.warranty) ? p.warranty : `${p.warranty} warranty`}</p>}
        {(seller || !p.shop) && smart !== undefined && (
          <dl className="pc2__earn"><div><dt>You pay</dt><dd>{rs(smart)}</dd></div><div><dt>You earn</dt><dd>{rs(Math.round((p.price - smart) * 100) / 100)}</dd></div></dl>
        )}
        <div className="pc2__foot">
          {!p.shop ? <Link className="s-btn s-btn--line" href={p.href} aria-label={`Open ${p.name}`}>View product</Link>
            : inStock.length === 0 ? !tile && <Link className="s-btn s-btn--line" href={p.href} aria-label={`${p.name} is sold out`}>View product</Link>
            : tile ? (single ? (
              <button className="pc2__buy" type="button" onClick={(e) => { if (done) return; onAdd(); flyToCart(e.currentTarget.closest(".pc2")?.querySelector(".pc2__img"), () => setDrawer(true)); }} aria-label={`Add ${p.name} to cart`}><span className="pc2__go" aria-hidden="true"><Icon id="plus" size={22} /></span><Icon id="bag" size={17} /> <span>Buy</span></button>
            ) : <Link className="pc2__buy" href={p.href} aria-label={`Choose an option of ${p.name}`}><span className="pc2__go" aria-hidden="true"><Icon id="chevron" size={22} /></span><span>Choose</span></Link>)
            : single ? (
              <button className={`s-btn ${done ? "pc2__done" : "s-btn--ink"}`} type="button" onClick={onAdd} aria-label={done ? `${p.name} added to cart` : `Add ${p.name} to cart`}><Icon id={done ? "check" : "bag"} size={17} key={String(done)} /> {done ? "Added" : "Add to cart"}</button>
            ) : <Link className="s-btn s-btn--ink" href={p.href} aria-label={`Choose an option of ${p.name}`}>Choose option</Link>}
        </div>
      </div>
    </article>
  );
}
