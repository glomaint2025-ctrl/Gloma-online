"use client";
/* eslint-disable @next/next/no-img-element */

import { useRef } from "react";
import { site } from "@/config/site";
import { ArrowRight } from "@/components/ui/Icons";
import { clamp, useScrub, type Frame } from "@/components/motion/scrub";

/** Where each product lands: x and y as a share of the screen from the box, height as a share of its height, and turn. */
const OUT = [
  { img: "kettle", x: -0.39, y: 0.49, h: 0.27, r: -14 },
  { img: "wall-charger", x: 0.39, y: 0.52, h: 0.23, r: 17 },
  { img: "measuring-tape", x: -0.3, y: 0.27, h: 0.18, r: -12 },
  { img: "hair-dryer", x: 0.31, y: 0.27, h: 0.18, r: 14 },
  { img: "herbal-soap", x: -0.4, y: 0.09, h: 0.12, r: 9 },
  { img: "steam-iron", x: 0.4, y: 0.09, h: 0.09, r: -14 },
];

function draw(root: HTMLElement, { p, W, H, phone }: Frame) {
  const e = 1 - (1 - clamp(p * 1.25)) ** 3;
  root.querySelectorAll<HTMLElement>('[data-s="fly"]').forEach((el, i) => {
    const o = OUT[i], y = phone ? Math.min(0.25, o.y * 0.6) : o.y;
    el.style.transform = `translate(-50%, ${(1 - e) * 0.18 * H}px) translate(${o.x * W * e * (phone ? 0.92 : 1)}px, ${-y * H * e}px) rotate(${o.r * e}deg) scale(${0.5 + 0.5 * e})`;
  });
}

/** Last banner: a parcel opens and the products fly out as the page scrolls. */
export default function FinalCta() {
  const { cta } = site;
  const ref = useRef<HTMLElement>(null);
  useScrub(ref, draw);
  return (
    <section ref={ref} id="start" className="ld-end" aria-labelledby="cta-title">
      <div className="ld-end__pin">
        <h2 id="cta-title">{cta.title.map((l) => <span key={l}>{l} </span>)}</h2>
        <div className="ld-end__ctas">
          <a href={cta.primary.href} className="btn btn--pill st__btn st__btn--dark">{cta.primary.label} <ArrowRight size={18} /></a>
          <a href={cta.secondary.href} className="btn btn--pill btn--light">{cta.secondary.label}</a>
        </div>
        <div aria-hidden="true">
          {OUT.map((o) => <img key={o.img} data-s="fly" className="ld-fly" src={`/showcase/${o.img}.webp`} alt="" loading="lazy" decoding="async" style={{ "--x": o.x, "--y": o.y, "--h": o.h, "--r": `${o.r}deg` } as React.CSSProperties} />)}
          <div className="ld-box"><img src="/brand/mark.png" alt="" loading="lazy" /></div>
        </div>
      </div>
    </section>
  );
}
