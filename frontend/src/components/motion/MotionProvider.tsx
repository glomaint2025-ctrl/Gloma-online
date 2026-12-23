"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/** Wraps each word of a heading in a span (nested accents are kept), so words can light up one by one. Runs once per heading. */
function splitWords(el: HTMLElement): HTMLElement[] {
  if (!el.dataset.split) {
    el.dataset.split = "1";
    const texts: Text[] = [];
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) texts.push(walk.currentNode as Text);
    texts.forEach((t) => t.replaceWith(...t.data.split(/(\s+)/).filter(Boolean).map((w) => {
      if (/^\s+$/.test(w)) return document.createTextNode(w);
      const s = document.createElement("span");
      s.className = "w"; s.textContent = w;
      return s;
    })));
  }
  return gsap.utils.toArray<HTMLElement>(el.querySelectorAll(".w"));
}

/**
 * Scroll choreography with GSAP + ScrollTrigger on native scrolling.
 * Content is visible without JavaScript; nothing animates for prefers-reduced-motion.
 * Below-the-fold set-up runs when the main thread is idle.
 */
export default function MotionProvider() {
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();
    const idle = (fn: () => void) => {
      if ("requestIdleCallback" in window) { const id = window.requestIdleCallback(fn, { timeout: 1200 }); return () => window.cancelIdleCallback(id); }
      const id = setTimeout(fn, 250); return () => clearTimeout(id);
    };

    mm.add("(prefers-reduced-motion: no-preference)", (ctx) => {
      // hero intro
      gsap.fromTo("[data-hero]", { y: 34, opacity: 0 }, { y: 0, opacity: 1, duration: 1.1, ease: "power3.out", stagger: 0.12, delay: 0.1 });
      gsap.fromTo(".hero .bgv", { scale: 1.12 }, { scale: 1, duration: 2.4, ease: "power2.out" });

      const cancel = idle(() => ctx.add(() => {
        // hero media drifts slower than the page
        gsap.to(".hero .bgv", { yPercent: 14, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });
        // the hero falls behind and dims while the handbag story slides over it
        gsap.to(".hero", { yPercent: 32, ease: "none", scrollTrigger: { trigger: ".hero", start: "bottom bottom", end: "bottom top", scrub: true } });
        gsap.to(".hero__content", { opacity: 0.15, ease: "none", scrollTrigger: { trigger: ".hero", start: "bottom 85%", end: "bottom 25%", scrub: true } });

        // gold line at the top: how far down the page you are
        gsap.to(".progress", { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: 0.3 } });

        // text strip: the two lines slide against each other
        gsap.utils.toArray<HTMLElement>("[data-strip]").forEach((el) => {
          const left = el.dataset.strip === "left";
          gsap.fromTo(el, { xPercent: left ? 0 : -30 }, { xPercent: left ? -30 : 0, ease: "none", scrollTrigger: { trigger: ".strip", start: "top bottom", end: "bottom top", scrub: 0.6 } });
        });

        // headings light up word by word
        const titles = gsap.utils.toArray<HTMLElement>(".h2[data-reveal]");
        titles.forEach((el) => {
          gsap.fromTo(splitWords(el), { opacity: 0.14, y: 14 }, { opacity: 1, y: 0, ease: "power1.out", stagger: 0.35, scrollTrigger: { trigger: el, start: "top 92%", end: "top 58%", scrub: 0.4 } });
        });

        // feature panels sink back as the next one slides over them
        const panels = gsap.utils.toArray<HTMLElement>("[data-panel]");
        panels.slice(0, -1).forEach((el, i) => {
          gsap.to(el, { scale: 0.93, ease: "none", scrollTrigger: { trigger: panels[i + 1], start: "top bottom", end: "top 110px", scrub: true } });
        });

        // the gold line through the four steps
        gsap.fromTo(".ld-line", { "--r": 0 }, { "--r": 1, ease: "none", scrollTrigger: { trigger: ".ld-line", start: "top 80%", end: "bottom 65%", scrub: 0.4 } });

        // single reveals
        gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((el) => {
          if (titles.includes(el)) return;
          const kind = el.dataset.reveal;
          const from = kind === "left" ? { x: -50, opacity: 0 } : kind === "zoom" ? { scale: 0.92, opacity: 0 } : { y: 36, opacity: 0 };
          gsap.fromTo(el, from, { x: 0, y: 0, scale: 1, opacity: 1, duration: 1.05, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 88%", once: true } });
        });

        // staggered groups
        gsap.utils.toArray<HTMLElement>("[data-stagger]").forEach((group) => {
          gsap.fromTo(group.children, { y: 60, opacity: 0, rotateX: -28, transformPerspective: 900, transformOrigin: "50% 100%" }, {
            y: 0, opacity: 1, rotateX: 0, clearProps: "transform", duration: 0.9, ease: "power3.out", stagger: { each: 0.06, amount: 0.45 },
            scrollTrigger: { trigger: group, start: "top 92%", once: true },
          });
        });

        // counters
        gsap.utils.toArray<HTMLElement>("[data-count]").forEach((el) => {
          const end = Number(el.dataset.count);
          const o = { v: 0 };
          gsap.to(o, {
            v: end, duration: 1.6, ease: "power2.out",
            onUpdate: () => { el.textContent = el.dataset.format ? Math.round(o.v).toLocaleString("en-LK") : String(Math.round(o.v)); },
            scrollTrigger: { trigger: el, start: "top 90%", once: true },
          });
        });

        ScrollTrigger.refresh();
      }));
      return () => cancel();
    });

    const refresh = () => ScrollTrigger.refresh();
    document.fonts?.ready.then(refresh);
    window.addEventListener("load", refresh);
    return () => { mm.revert(); window.removeEventListener("load", refresh); };
  }, []);

  return <div className="progress" aria-hidden="true" />;
}
