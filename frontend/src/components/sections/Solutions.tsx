"use client";
/* eslint-disable @next/next/no-img-element */

import { useState } from "react";
import { site } from "@/config/site";
import { ArrowRight } from "@/components/ui/Icons";

/** Three doors, one per kind of visitor. One is open at a time: hover or press a door to open it. */
export default function Solutions() {
  const { solutions } = site;
  const [open, setOpen] = useState(0);
  return (
    <section id="solutions" className="ld ld-ways" aria-labelledby="solutions-title">
      <h2 id="solutions-title" className="h2 ld-h" data-reveal>{solutions.title}</h2>
      <div className="ld-doors">
        {solutions.items.map((s, i) => (
          <div key={s.door} className="ld-door" data-open={i === open || undefined} onPointerEnter={(e) => { if (e.pointerType === "mouse") setOpen(i); }}>
            <button type="button" aria-expanded={i === open} aria-controls={`door-${i}`} onClick={() => setOpen(i)} style={{ background: s.bg, color: s.on }}>
              <img src={`/showcase/${s.img}.webp`} alt="" loading="lazy" decoding="async" /><span>{s.door}</span>
            </button>
            <div id={`door-${i}`} className="ld-room" inert={i !== open}>
              <h3>{s.title}</h3>
              <ul>{s.points.map((p) => <li key={p}>{p}</li>)}</ul>
              <a href={s.cta.href} className="btn btn--pill st__btn st__btn--dark">{s.cta.label} <ArrowRight size={18} /></a>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
