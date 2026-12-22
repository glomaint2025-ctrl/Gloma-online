"use client";

import { useState, useTransition } from "react";
import { Icon } from "@/components/ui/Icons";
import { submitReviewAction } from "@/server/reviews/actions";

type Item = { itemId: string; name: string; option: string; imageId: string | null; rating: number | null; body: string | null; hidden: boolean | null };
const WORDS = ["", "Poor", "Not great", "Okay", "Good", "Excellent"];

/** On the customer's order page once delivered: tap stars and add a few words for each product. */
export default function ReviewItems({ access, items }: { access: string; items: Item[] }) {
  const [saved, setSaved] = useState(() => new Set(items.filter((i) => i.rating).map((i) => i.itemId)));
  const done = saved.size;
  return (
    <section className="rv2" aria-labelledby="rv2-h">
      <header>
        <span className="rv2__icon"><Icon id="star" size={22} /></span>
        <div><h2 id="rv2-h">How was your order?</h2><p>Your review helps other shoppers. We show your first name only.</p></div>
        <span className="rv2__count">{done}/{items.length}</span>
      </header>
      <ul>{items.map((it) => <ReviewOne key={it.itemId} access={access} it={it} onSaved={() => setSaved((s) => new Set(s).add(it.itemId))} />)}</ul>
    </section>
  );
}

function ReviewOne({ access, it, onSaved }: { access: string; it: Item; onSaved: () => void }) {
  const [rating, setRating] = useState(it.rating ?? 0);
  const [hover, setHover] = useState(0);
  const [body, setBody] = useState(it.body ?? "");
  const [saved, setSaved] = useState(!!it.rating);
  const [open, setOpen] = useState(!it.rating);
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  const show = hover || rating;
  const save = () => start(async () => {
    setErr("");
    const r = await submitReviewAction(access, it.itemId, rating, body);
    if (r.error) { setErr(r.error); return; }
    setSaved(true); setOpen(false); onSaved();
  });
  if (it.hidden) return null;
  return (
    <li className="rv2-item" data-saved={saved}>
      <div className="rv2-item__top">
        {it.imageId ? <img src={`/media/products/${it.imageId}-sm.webp`} alt="" width={52} height={52} loading="lazy" /> : <span className="rv2-item__ph"><Icon id="box" size={20} /></span>}
        <div className="rv2-item__name"><b>{it.name}</b>{it.option && <small>{it.option}</small>}</div>
        {saved && !open && <button type="button" className="rv2-edit" onClick={() => setOpen(true)}>Edit</button>}
      </div>
      <div className="rv2-stars" role="radiogroup" aria-label={`Stars for ${it.name}`} onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n === 1 ? "" : "s"}: ${WORDS[n]}`} data-on={n <= show} disabled={!open}
            onMouseEnter={() => setHover(n)} onClick={() => { setRating(n); setOpen(true); }}
            onKeyDown={(e) => { if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); setRating(Math.min(5, (rating || 0) + 1)); } if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); setRating(Math.max(1, (rating || 2) - 1)); } }}>
            ★
          </button>
        ))}
        <span className="rv2-word" aria-live="polite">{show ? WORDS[show] : "Tap to rate"}</span>
      </div>
      {open && rating > 0 && (
        <div className="rv2-write">
          <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} rows={3} placeholder="What did you like? How is the quality? (optional)" aria-label={`Review of ${it.name}`} />
          <div className="rv2-write__bar">
            <small>{body.length}/1000</small>
            <button type="button" className="s-btn s-btn--ink s-btn--sm" disabled={busy} onClick={save}>{busy ? "Saving…" : saved ? "Save changes" : "Post review"}</button>
          </div>
        </div>
      )}
      {saved && !open && <p className="rv2-thanks"><Icon id="check" size={15} /> Thank you! Your review is on the product page.{body && <span>“{body.length > 120 ? `${body.slice(0, 120)}…` : body}”</span>}</p>}
      {err && <p className="s-field__err" role="alert">{err}</p>}
    </li>
  );
}
