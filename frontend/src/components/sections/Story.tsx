"use client";
/* eslint-disable @next/next/no-img-element */

import { useRef } from "react";
import { site } from "@/config/site";
import { ArrowRight } from "@/components/ui/Icons";
import { at, clamp, jumpTo, place, useScrub, type Frame } from "@/components/motion/scrub";

const { story } = site;
const { example } = story;
const LAST = story.scenes.length - 1;
const SPAN = LAST + 0.35; // the last scene holds a little before the page moves on
const rs = (n: number) => `Rs ${Math.round(n).toLocaleString("en-US")}`;
const COLORS = [[15, 41, 80], [31, 68, 118], [8, 24, 48], [31, 68, 118], [15, 41, 80], [240, 202, 125]];
/** Products around the handbag in the second scene: side, height and size as a share of the handbag. */
const AROUND = [
  { img: "headphones", x: -1.02, y: -0.62, h: 0.5 },
  { img: "shoe", x: 0.98, y: -0.55, h: 0.6 },
  { img: "speaker", x: -0.95, y: 0.72, h: 0.4 },
  { img: "desk-lamp", x: 1.02, y: 0.62, h: 0.6 },
];

function draw(root: HTMLElement, { p: done, W, H, phone }: Frame) {
  const $ = (k: string) => root.querySelector<HTMLElement>(`[data-s="${k}"]`)!;
  const all = (k: string) => root.querySelectorAll<HTMLElement>(`[data-s="${k}"]`);
  const u = phone ? Math.min(W * 0.8, H * 0.42) : Math.min(W * 0.36, H * 0.62); // same as --u in globals.css
  const raw = done * SPAN, step = Math.floor(raw);
  const p = clamp(step + clamp((raw - step - 0.28) / 0.62), 0, LAST); // each scene rests, then moves to the next
  const scene = Math.round(p), a = Math.floor(p), b = Math.min(LAST, a + 1);

  root.style.backgroundColor = `rgb(${COLORS[a].map((v, i) => Math.round(v + (COLORS[b][i] - v) * (p - a))).join(",")})`;
  root.style.color = p > LAST - 0.4 ? "#081830" : "#fff";
  all("word").forEach((e, i) => { e.style.opacity = String(0.08 * clamp(1 - Math.abs(i - p) * 2)); e.style.transform = `translateX(${(i - p) * 22}vw)`; });
  all("dot").forEach((e, i) => e.toggleAttribute("data-on", i === scene));
  all("cap").forEach((e, i) => {
    const d = p - i;
    e.style.opacity = String(clamp(1 - Math.abs(d) * 2.6));
    e.style.pointerEvents = i === scene ? "auto" : "none";
    e.style.transform = phone ? `translateY(${-d * 50}px)` : `translateY(calc(-50% - ${d * 130}px))`;
  });

  const short = phone && H < 700; // small phones: a smaller bag leaves room for the heading
  const inPhone = -u * 0.09 * (phone ? 0.75 : 1);
  place($("bag"),
    at(p, [[1, 0], [2, -u * 0.24], [3, 0]]),
    at(p, [[0, short ? -u * 0.14 : phone ? -u * 0.05 : 0], [1, 0], [2, 0], [3, inPhone], [3.4, inPhone], [3.85, u * 0.1]]),
    at(p, [[0, short ? 0.62 : phone ? 0.84 : 1.12], [1, 0.86], [2, 0.9], [3, phone ? 0.3 : 0.36], [3.85, 0.12]]),
    at(p, [[0, -7], [1, 0], [2, -9], [3, 0]]),
    at(p, [[3.55, 1], [3.85, 0]]));
  all("around").forEach((e, i) => {
    const o = AROUND[i], z = at(p, [[0.25, 1.9], [1, 1], [1.8, 0.5]]);
    place(e, o.x * u * z * (phone ? 0.52 : 0.62), o.y * u * z * 0.62, 1, (z - 1) * 25 * o.x, at(p, [[0.25, 0], [1, 1], [1.8, 0]]));
  });

  place($("price"), u * (phone ? 0.2 : 0.36), u * 0.3 + at(p, [[1.3, 160], [2, 0], [2.6, -90]]), phone ? 0.82 : 1, at(p, [[1.3, 14], [2, 3]]), at(p, [[1.35, 0], [1.85, 1], [2.25, 1], [2.6, 0]]));
  const profit = example.profit * at(p, [[1.5, 0], [1.98, 1]]);
  $("sell").textContent = rs(example.company + profit);
  $("keep").textContent = rs(profit);

  place($("phone"), 0, at(p, [[2.3, H * 0.8], [3, 0], [3.5, 0], [4, -H]]), Math.min(1.35, (H * (phone ? 0.46 : 0.76)) / 570), at(p, [[2.3, 16], [3, 0]]), at(p, [[2.3, 0], [2.5, 1], [3.8, 1], [4, 0]]));

  // the parcel follows a curved road; the gold line is drawn behind it
  const rx = phone ? [-0.05, 0.5, 1.06] : [0.4, 0.69, 1.05], ry = phone ? [0.44, 0.32, 0.18] : [0.86, 0.52, 0.24];
  const curve = (q: number[], t: number) => (1 - t) ** 2 * q[0] + 2 * t * (1 - t) * (2 * q[1] - (q[0] + q[2]) / 2) + t * t * q[2];
  const go = at(p, [[3.45, 0], [4, 0.5], [4.55, 1]]);
  place($("box"), (curve(rx, go) - rx[1]) * W, (curve(ry, go) - ry[1]) * H, at(p, [[3.45, 0.4], [4, phone ? 0.85 : 1.15], [4.55, 0.5]]), 0, at(p, [[3.45, 0], [3.65, 1], [4.4, 1], [4.58, 0]]));
  $("cube").style.transform = `translate(-50%, -50%) rotateX(-22deg) rotateY(${-34 + (p - 4) * 110}deg)`;
  let d = "";
  for (let i = 0; i <= 30 * go; i++) d += `${i ? "L" : "M"}${(curve(rx, i / 30) * 1000).toFixed(1)} ${(curve(ry, i / 30) * 600).toFixed(1)}`;
  const road = root.querySelector<SVGElement>(".st__road")!;
  road.firstElementChild!.setAttribute("d", d || "M0 0");
  road.style.opacity = String(at(p, [[3.45, 0], [3.7, 1], [4.35, 1], [4.6, 0]]));

  place($("sum"), 0, at(p, [[4.4, 120], [5, 0]]), at(p, [[4.4, 0.7], [5, 1]]), 0, at(p, [[4.45, 0], [4.9, 1]]));
  $("sum").firstElementChild!.textContent = rs(example.profit * example.sales * at(p, [[4.5, 0], [4.98, 1]]));
}

/** Opening story: one handbag goes from the shelf to the reseller's profit as the page scrolls. */
export default function Story() {
  const ref = useRef<HTMLElement>(null);
  useScrub(ref, draw);

  return (
    <section ref={ref} id="top" className="st" aria-labelledby="st-title">
      <div className="st__pin">
        <div aria-hidden="true">
          {story.scenes.map((s) => <span key={s.word} data-s="word" className="st__word">{s.word}</span>)}
          <svg className="st__road" viewBox="0 0 1000 600" preserveAspectRatio="none"><path fill="none" stroke="#f0ca7d" strokeWidth="4" strokeLinecap="round" vectorEffect="non-scaling-stroke" /></svg>
          {AROUND.map((o) => <div key={o.img} data-s="around" className="st__obj"><img src={`/showcase/${o.img}.webp`} alt="" style={{ height: `calc(var(--u) * ${o.h})` }} fetchPriority="low" decoding="async" /></div>)}
          <div data-s="phone" className="st__obj">
            <div className="st__phone"><div>
              <b>{example.shop}</b><i /><strong>{example.product}</strong><strong>{rs(example.company + example.profit)}</strong><em>Share on WhatsApp</em>
            </div></div>
          </div>
          <div data-s="bag" className="st__obj st__bag"><img src="/showcase/handbag.webp" width={732} height={938} alt="" fetchPriority="high" /></div>
          <div data-s="price" className="st__obj">
            <div className="st__price"><small>Example</small>
              <p>Company price <span>{rs(example.company)}</span></p>
              <p>You sell for <span data-s="sell">{rs(example.company)}</span></p>
              <p>You keep <span data-s="keep">{rs(0)}</span></p>
            </div>
          </div>
          <div data-s="box" className="st__obj"><div className="st__cube" data-s="cube"><i /><i /><i /><i><img src="/brand/mark.png" alt="" /></i></div></div>
          <div data-s="sum" className="st__obj"><span className="st__sum">{rs(example.profit * example.sales)}</span></div>
        </div>

        {story.scenes.map((s, i) => (
          // keyboard focus on a button in a later scene brings that scene into view
          <div key={s.word} data-s="cap" className="st__cap" onFocus={(e) => { if (e.target.matches(":focus-visible")) jumpTo(ref.current, i ? (i + 0.12) / SPAN : 0); }}>
            {i === 0 ? <h1 id="st-title" data-hero>{s.title}</h1> : <h2>{s.title}</h2>}
            <p data-hero={i === 0 ? "" : undefined}>{s.copy}</p>
            {s.ctas && <div className="st__ctas" data-hero={i === 0 ? "" : undefined}>{s.ctas.map((c) => <a key={c.label} href={c.href} className={`btn btn--pill st__btn st__btn--${c.kind}`}>{c.label} {c.kind !== "ghost" && <ArrowRight size={18} />}</a>)}</div>}
          </div>
        ))}
        <div className="st__dots" aria-hidden="true">{story.scenes.map((s) => <i key={s.word} data-s="dot" />)}</div>
      </div>
    </section>
  );
}
