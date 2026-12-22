"use client";

import { useEffect, useRef, useState } from "react";
import { site } from "@/config/site";
import BgVideo from "@/components/ui/BgVideo";

/**
 * Sticky film frame + four steps. The frame shows the footage for the step under the
 * reading line; only the active step's video is mounted, the others show their posters.
 */
export default function HowItWorks() {
  const { how } = site;
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLLIElement | null)[]>([]);
  // Phones: the steps are a swipe deck; the card in view plays its footage.
  const deck = useRef<HTMLOListElement>(null);
  const [card, setCard] = useState(0);
  useEffect(() => {
    const el = deck.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) setCard(Number((e.target as HTMLElement).dataset.card)); }),
      { root: el, threshold: 0.6 },
    );
    el.querySelectorAll("[data-card]").forEach((c) => io.observe(c));
    return () => io.disconnect();
  }, []);
  const toCard = (n: number) => {
    const el = deck.current; const c = el?.children[n] as HTMLElement | undefined;
    if (el && c) el.scrollTo({ left: c.offsetLeft - el.offsetLeft, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.step)); }),
      { rootMargin: "-45% 0px -45% 0px" },
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <section id="how" className="how section" aria-labelledby="how-title">
      <div className="container">
        <header className="section-head section-head--light">
          <p className="kicker" data-reveal>{how.kicker}</p>
          <h2 id="how-title" className="h2" data-reveal>{how.title}</h2>
        </header>

        <div className="how__grid">
          <div className="how__frame" aria-hidden="true">
            {how.steps.map((s, n) => (
              <img key={s.title} src={s.video.poster} alt="" className="how__poster" data-on={n === active} loading="lazy" decoding="async" width={1920} height={1080} />
            ))}
            <BgVideo key={active} clip={how.steps[active].video} className="how__video" control={false} />
            <div className="how__frame-ui">
              <span className="how__count">{String(active + 1).padStart(2, "0")} <i>/ {String(how.steps.length).padStart(2, "0")}</i></span>
              <span className="how__bar"><span style={{ transform: `scaleX(${(active + 1) / how.steps.length})` }} /></span>
            </div>
          </div>

          <div className="how__mobile">
            <ol className="how__deck" ref={deck} aria-label="Steps">
              {how.steps.map((s, n) => (
                <li key={s.title} className="how__card" data-card={n} data-on={n === card} aria-current={n === card ? "step" : undefined}>
                  <div className="how__media" aria-hidden="true">
                    <img src={s.video.poster} alt="" loading="lazy" decoding="async" width={1920} height={1080} />
                    {n === card && <BgVideo clip={s.video} className="how__cardvid" control={false} />}
                    <span className="how__badge">{String(n + 1).padStart(2, "0")} / {String(how.steps.length).padStart(2, "0")}</span>
                  </div>
                  <h3>{s.title}</h3>
                  <p>{s.copy}</p>
                </li>
              ))}
            </ol>
            <div className="how__nav">
              <button type="button" onClick={() => toCard(Math.max(0, card - 1))} disabled={card === 0} aria-label="Previous step">‹</button>
              <div className="how__dots">
                {how.steps.map((s, n) => <button key={s.title} type="button" aria-label={`Step ${n + 1}: ${s.title}`} aria-pressed={n === card} onClick={() => toCard(n)} />)}
              </div>
              <button type="button" onClick={() => toCard(Math.min(how.steps.length - 1, card + 1))} disabled={card === how.steps.length - 1} aria-label="Next step">›</button>
            </div>
          </div>

          <ol className="how__steps">
            {how.steps.map((s, n) => (
              <li key={s.title} ref={(el) => { refs.current[n] = el; }} data-step={n} className="how__step" data-on={n === active}>
                <span className="how__n">{String(n + 1).padStart(2, "0")}</span>
                <div>
                  <h3>{s.title}</h3>
                  <p>{s.copy}</p>
                </div>
                <img src={s.video.poster} alt="" className="how__step-img" loading="lazy" decoding="async" width={1920} height={1080} />
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
