"use client";
/* eslint-disable @next/next/no-img-element */

import { useRef } from "react";
import { site } from "@/config/site";
import { ArrowRight } from "@/components/ui/Icons";
import { at, clamp, jumpTo, useScrub, type Frame } from "@/components/motion/scrub";

const { runway } = site;
const ITEMS = runway.items;
const END = ITEMS.length - 1;

function draw(root: HTMLElement, { p: done, phone }: Frame) {
  const raw = done * END, step = Math.floor(raw);
  const p = step + at(raw - step, [[0.2, 0], [0.8, 1]]); // each product rests under the light
  const cards = root.querySelectorAll<HTMLElement>('[data-s="card"]');
  const w = cards[0].offsetWidth, h = cards[0].offsetHeight;
  root.querySelectorAll<HTMLElement>('[data-s="glow"]').forEach((e, i) => { e.style.opacity = String(clamp(1 - Math.abs(i - p))); });
  cards.forEach((e, i) => {
    const d = i - p, far = Math.abs(d), near = clamp(1 - far);
    e.style.transform = `translate(-50%, -50%) translate3d(${d * w * (phone ? 1.02 : 1.12)}px, ${far * 18}px, ${-far * 170}px) rotateY(${clamp(d, -2.4, 2.4) * -24}deg)`;
    e.style.opacity = String(clamp(3.4 - far));
    e.style.visibility = far > 3.39 ? "hidden" : "visible";
    e.style.zIndex = String(20 - Math.round(far * 4));
    e.querySelector("img")!.style.transform = `translate(-50%, -50%) translate(${d * -46}px, ${-near * h * 0.09}px) scale(${0.86 * (1 + 0.2 * near)}) rotate(${d * 7}deg)`;
  });
}

/** Products walk into a spotlight one by one as the page scrolls. Choosing a card brings it to the front. */
export default function Runway() {
  const ref = useRef<HTMLElement>(null);
  useScrub(ref, draw);

  return (
    <section ref={ref} id="products" className="rw" aria-labelledby="rw-title">
      <div className="rw__pin">
        <div className="rw__light" aria-hidden="true">{ITEMS.map((p) => <i key={p.img} data-s="glow" style={{ "--c": p.bg } as React.CSSProperties} />)}<b /><u /></div>
        <h2 id="rw-title" className="rw__title">{runway.title}</h2>
        <ul className="rw__run">
          {ITEMS.map((p, i) => (
            <li key={p.img} data-s="card" className="rw__card" data-on={p.on} style={{ "--c": p.bg, "--size": p.size } as React.CSSProperties}>
              <button type="button" onClick={() => jumpTo(ref.current, i / END)} onFocus={(e) => { if (e.target.matches(":focus-visible")) jumpTo(ref.current, i / END); }}>
                <img src={`/showcase/${p.img}.webp`} width={p.w} height={p.h} alt="" loading="lazy" decoding="async" draggable={false} />
                <span>{p.name}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="rw__foot container">
          <p>{runway.copy}</p>
          <a href={runway.cta.href} className="btn btn--pill st__btn">{runway.cta.label} <ArrowRight size={18} /></a>
        </div>
      </div>
    </section>
  );
}
