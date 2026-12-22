"use client";

import { site } from "@/config/site";
import { ArrowRight, ArrowUpRight, Icon } from "@/components/ui/Icons";

/** Light follows the pointer across a tile (desktop only; touch has no hover). */
const spot = (e: React.PointerEvent<HTMLAnchorElement>) => {
  if (e.pointerType !== "mouse") return;
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--x", `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty("--y", `${e.clientY - r.top}px`);
};

export default function Categories() {
  const { categories } = site;
  const origins = categories.items.slice(0, 3);
  const rest = categories.items.slice(3);
  return (
    <section id="categories" className="categories section" aria-labelledby="categories-title">
      <div className="container">
        <header className="section-head section-head--split">
          <div>
            <p className="kicker" data-reveal>{categories.kicker}</p>
            <h2 id="categories-title" className="h2" data-reveal>{categories.title}</h2>
          </div>
          <a href={categories.all.href} className="btn btn--outline btn--pill" data-reveal>
            {categories.all.label} <ArrowRight size={18} />
          </a>
        </header>

        <ul className="cx-origins" data-stagger>
          {origins.map((c, n) => (
            <li key={c.label}>
              <a href={c.href} className="cx-big" data-tone={n} onPointerMove={spot}>
                <span className="cx-big__icon"><Icon id={c.icon} size={30} /></span>
                <span className="cx-big__text"><b>{c.label}</b><small>{c.hint}</small></span>
                <span className="cx-go" aria-hidden="true"><ArrowUpRight size={18} /></span>
              </a>
            </li>
          ))}
        </ul>

        <ul className="cx-grid" data-stagger>
          {rest.map((c) => (
            <li key={c.label}>
              <a href={c.href} className="cx" onPointerMove={spot}>
                <span className="cx__icon"><Icon id={c.icon} size={24} /></span>
                <span className="cx__text"><b>{c.label}</b><small>{c.hint}</small></span>
                <ArrowUpRight size={17} className="cx__arrow" />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
