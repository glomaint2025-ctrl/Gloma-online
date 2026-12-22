"use client";

import { useRef, useState } from "react";
import { site } from "@/config/site";
import { ArrowRight, Check, Icon } from "@/components/ui/Icons";

const ICON = ["store", "bag", "box"];
const TAB = ["I want to sell", "I want to buy", "I have products"];

/** Three ways to use Gloma Online, as tabs: one panel at a time instead of three long cards. */
export default function Solutions() {
  const { solutions } = site;
  const [on, setOn] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const key = (e: React.KeyboardEvent, n: number) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    const m = (n + d + solutions.items.length) % solutions.items.length;
    setOn(m); tabs.current[m]?.focus();
  };
  const s = solutions.items[on];
  return (
    <section id="solutions" className="solutions section" aria-labelledby="solutions-title">
      <div className="container">
        <header className="section-head">
          <p className="kicker" data-reveal>{solutions.kicker}</p>
          <h2 id="solutions-title" className="h2" data-reveal>{solutions.title}</h2>
        </header>
        <div className="sol" data-reveal>
          <div className="sol__tabs" role="tablist" aria-label="Ways to use Gloma Online">
            {solutions.items.map((it, n) => (
              <button key={it.title} ref={(el) => { tabs.current[n] = el; }} role="tab" id={`sol-t${n}`} aria-controls="sol-panel" aria-selected={n === on} tabIndex={n === on ? 0 : -1} onClick={() => setOn(n)} onKeyDown={(e) => key(e, n)}>
                <Icon id={ICON[n]} size={18} /> {TAB[n] ?? it.title}
              </button>
            ))}
            <span className="sol__ink" style={{ ["--i" as string]: on }} aria-hidden="true" />
          </div>
          <article key={on} id="sol-panel" role="tabpanel" aria-labelledby={`sol-t${on}`} className={`sol__panel panel--${s.tone}`}>
            <div>
              <h3>{s.title}</h3>
              <p>{s.copy}</p>
              <a href={s.cta.href} className="btn btn--pill btn--light">{s.cta.label} <ArrowRight size={18} /></a>
            </div>
            <ul>
              {s.points.map((p, n) => <li key={p} style={{ ["--d" as string]: `${n * 70}ms` }}><Check size={20} /> {p}</li>)}
            </ul>
          </article>
        </div>
      </div>
    </section>
  );
}
