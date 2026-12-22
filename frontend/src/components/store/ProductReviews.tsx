"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icons";
import type { ReviewSummary } from "@/server/reviews/service";
import Stars from "./Stars";

const when = (d: Date) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Colombo" });

/** Reviews from customers whose order was delivered: the average, how many of each star, and what they wrote. */
export default function ProductReviews({ r }: { r: ReviewSummary }) {
  const [all, setAll] = useState(false);
  const [only, setOnly] = useState(0);
  const list = r.list.filter((x) => !only || x.rating === only);
  const shown = all ? list : list.slice(0, 4);
  return (
    <section className="s-section rs" id="reviews" aria-labelledby="rs-h">
      <div className="s-section__head"><h2 id="rs-h">Customer reviews</h2></div>
      {r.count === 0 ? (
        <div className="rs-none"><span><Icon id="star" size={24} /></span><p><b>No reviews yet.</b> Customers can review this product after it is delivered to them.</p></div>
      ) : (
        <div className="rs-grid">
          <div className="rs-sum">
            <p className="rs-big"><b>{r.average.toFixed(1)}</b><span>out of 5</span></p>
            <Stars value={r.average} size={22} />
            <p className="rs-n">{r.count} review{r.count === 1 ? "" : "s"} from verified buyers</p>
            <ul className="rs-bars" aria-label="Reviews by stars">
              {[5, 4, 3, 2, 1].map((s, i) => {
                const n = r.stars[s - 1];
                return (
                  <li key={s}>
                    <button type="button" aria-pressed={only === s} disabled={!n} onClick={() => setOnly(only === s ? 0 : s)} aria-label={`${s} stars: ${n} review${n === 1 ? "" : "s"}`}>
                      <span>{s} ★</span><i style={{ ["--w" as string]: r.count ? n / r.count : 0, ["--i" as string]: i }} /><small>{n}</small>
                    </button>
                  </li>
                );
              })}
            </ul>
            {only > 0 && <button type="button" className="rs-clear" onClick={() => setOnly(0)}>Show all stars</button>}
          </div>
          <div>
            <ul className="rs-list">
              {shown.map((x, k) => (
                <li key={x.id} style={{ ["--i" as string]: k }}>
                  <div className="rs-who"><span className="rs-av" aria-hidden="true">{x.author.slice(0, 1).toUpperCase()}</span><div><b>{x.author}</b><small><Icon id="check" size={12} /> Verified buyer · {when(x.at)}</small></div><Stars value={x.rating} size={15} /></div>
                  {x.body && <p>{x.body}</p>}
                </li>
              ))}
            </ul>
            {list.length > 4 && <button type="button" className="s-btn s-btn--line s-btn--sm rs-more" onClick={() => setAll((a) => !a)}>{all ? "Show fewer" : `Show all ${list.length} reviews`}</button>}
          </div>
        </div>
      )}
    </section>
  );
}
