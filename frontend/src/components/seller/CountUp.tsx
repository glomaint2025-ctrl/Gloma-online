"use client";

import { useEffect, useRef, useState } from "react";

/** A number that counts up from zero when it first shows (shown at once when motion is reduced). */
export default function CountUp({ value, money, className }: { value: number; money?: boolean; className?: string }) {
  const fmt = (n: number) => (money ? `Rs ${Math.round(n).toLocaleString("en-LK")}` : Math.round(n).toLocaleString("en-LK"));
  const [shown, setShown] = useState(value);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(value); return; }
    let raf = 0;
    const start = performance.now(), dur = 1100;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / dur);
      setShown(value * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    setShown(0);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span ref={ref} className={className} aria-label={fmt(value)}><span aria-hidden="true">{fmt(shown)}</span></span>;
}
