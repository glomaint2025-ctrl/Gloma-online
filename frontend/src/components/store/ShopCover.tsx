"use client";

import { useEffect, useRef } from "react";

/** A shop's cover, shown whole: it drifts gently and, with a mouse, leans towards the pointer. Still for people who ask for less motion. */
export default function ShopCover({ src }: { src: string }) {
  const card = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    let frame = 0;
    const lean = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        card.current?.style.setProperty("--ry", `${(e.clientX / innerWidth - 0.5) * 16}deg`);
        card.current?.style.setProperty("--rx", `${(0.5 - e.clientY / innerHeight) * 12}deg`);
      });
    };
    window.addEventListener("pointermove", lean, { passive: true });
    return () => { window.removeEventListener("pointermove", lean); cancelAnimationFrame(frame); };
  }, []);
  return <div className="sfh-cov"><div><span ref={card}><img src={src} alt="" fetchPriority="high" /></span></div></div>;
}
