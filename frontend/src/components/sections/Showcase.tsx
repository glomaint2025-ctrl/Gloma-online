"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { site } from "@/config/site";
import { ArrowRight, PlayPause } from "@/components/ui/Icons";

const { showcase } = site;
const ITEMS = showcase.items;
const N = ITEMS.length;
const HOLD = 4000;

/** Shortest way round the ring from the front item: 0 is the front, negative is to the left. */
const offset = (n: number, front: number) => {
  const d = (n - front + N) % N;
  return d > N / 2 ? d - N : d;
};

/**
 * Products on a turning 3D ring. Each one floods the stage with its own colour.
 * It turns by itself while on screen; the pause button stops it.
 */
export default function Showcase() {
  const [{ i, prev }, setAt] = useState({ i: 0, prev: 0 });
  const [auto, setAuto] = useState(false);
  const [seen, setSeen] = useState(false);
  const stage = useRef<HTMLElement>(null);
  const start = useRef<{ x: number; id: number } | null>(null);
  const cur = ITEMS[i];

  const go = useCallback((to: number) => setAt((s) => { const n = (to + N) % N; return n === s.i ? s : { i: n, prev: s.i }; }), []);
  /** Choosing a product restarts the wait, so the visitor gets the full time with it. Only the pause button stops the show. */
  const pick = (to: number) => go(to);

  useEffect(() => {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) setAuto(true);
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.2 });
    if (stage.current) io.observe(stage.current);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!auto || !seen) return;
    const id = window.setTimeout(() => { if (!document.hidden) go(i + 1); }, HOLD);
    const back = () => { if (!document.hidden) go(i + 1); };
    document.addEventListener("visibilitychange", back);
    return () => { window.clearTimeout(id); document.removeEventListener("visibilitychange", back); };
  }, [auto, seen, i, go]);

  const set = (k: string, v: string) => stage.current?.style.setProperty(k, v);
  const down = (e: React.PointerEvent) => { if (e.button === 0) start.current = { x: e.clientX, id: e.pointerId }; };
  const move = (e: React.PointerEvent) => {
    if (start.current?.id === e.pointerId) { set("--drag", `${(e.clientX - start.current.x) * 0.5}px`); return; }
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    set("--tx", String(((e.clientX - r.left) / r.width - 0.5) * 2));
    set("--ty", String(((e.clientY - r.top) / r.height - 0.5) * 2));
  };
  const up = (e: React.PointerEvent) => {
    const s = start.current;
    start.current = null;
    set("--drag", "0px");
    if (!s || e.type === "pointercancel") return;
    const dx = e.clientX - s.x;
    if (Math.abs(dx) > 40) pick(i + (dx < 0 ? 1 : -1));
  };
  const leave = (e: React.PointerEvent) => { if (start.current) up(e); set("--tx", "0"); set("--ty", "0"); };

  return (
    <section ref={stage} id="products" className="sx" data-on={cur.on} data-auto={(auto && seen) || undefined} aria-labelledby="sx-title" style={{ background: ITEMS[prev].bg }}>
      <span key={i} className="sx__flood" style={{ background: cur.bg }} aria-hidden="true" />
      <span key={`w${i}`} className="sx__word" aria-hidden="true">{[...cur.word].map((c, n) => <i key={n} style={{ "--n": n } as React.CSSProperties}>{c}</i>)}</span>

      <header className="sx__head container">
        <p className="kicker" data-reveal>{showcase.kicker}</p>
        <h2 id="sx-title" className="h2" data-reveal>{showcase.title}</h2>
      </header>

      <div className="sx__ring" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={leave}>
        <div className="sx__tilt">
          {ITEMS.map((p, n) => {
            const d = offset(n, i);
            return (
              <div key={p.img} className="sx__item" data-d={d} style={{ "--d": d, "--a": Math.abs(d), "--size": p.size } as React.CSSProperties} aria-hidden={d !== 0}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/showcase/${p.img}.webp`} width={p.w} height={p.h} alt={d === 0 ? p.name : ""} loading="lazy" decoding="async" draggable={false} />
                <span className="sx__shadow" />
              </div>
            );
          })}
        </div>
      </div>

      <div className="sx__foot container">
        <div className="sx__info" aria-live={auto ? "off" : "polite"}>
          <div key={i}>
            <h3>{cur.name}</h3>
            <p>{cur.copy}</p>
          </div>
        </div>
        <div className="sx__ctl">
          <button type="button" className="sx__btn sx__btn--back" onClick={() => pick(i - 1)} aria-label="Previous product"><ArrowRight size={19} /></button>
          <ul className="sx__thumbs">
            {ITEMS.map((p, n) => (
              <li key={p.img}>
                <button type="button" onClick={() => pick(n)} aria-label={p.name} aria-current={n === i || undefined}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/showcase/${p.img}-sm.webp`} alt="" width={34} height={34} loading="lazy" />
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="sx__btn" onClick={() => pick(i + 1)} aria-label="Next product"><ArrowRight size={19} /></button>
          <button type="button" className="sx__btn sx__btn--play" onClick={() => setAuto((a) => !a)} aria-label={auto ? "Pause the product show" : "Play the product show"}><PlayPause playing={auto} /></button>
        </div>
        <a href={showcase.cta.href} className="btn btn--pill sx__cta">{showcase.cta.label} <ArrowRight size={18} /></a>
      </div>
    </section>
  );
}
