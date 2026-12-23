"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icons";
import ShareTiles from "@/components/seller/ShareTiles";
import type { ResellerShare } from "@/server/marketplace/viewer";
import { marginPct, rs, type StoreItem, type StoreVariant } from "@/store/item";
import { useStore } from "@/store/state";

/** What only a signed-in reseller (or staff) sees on a product page: their own link to it, and the margin at a price they try. */
export default function ResellerTools({ p, v, reseller, add = null }: { p: StoreItem; v: StoreVariant; reseller: ResellerShare | null; add?: React.ReactNode }) {
  const { seller, canSeeSmart, smartOf, wantSmart } = useStore();
  useEffect(() => { if (seller) wantSmart(p.variants.map((x) => x.id)); }, [seller, p.variants, wantSmart]);

  // Seller calculator: from the Smart Price up to twice the suggested price.
  const smart = v.smart ?? smartOf[v.id];
  const [sell, setSell] = useState(v.price);
  useEffect(() => setSell(v.price), [v]);
  const prof = smart !== undefined ? Math.round((sell - smart) * 100) / 100 : 0;

  return (
    <>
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
              {add ?? <Link className="s-btn s-btn--ink s-btn--sm" href={`/shop/${p.slug}`}><Icon id="store" size={16} /> Add to my shop</Link>}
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
    </>
  );
}
