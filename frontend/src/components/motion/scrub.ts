import { useEffect, useRef, type RefObject } from "react";

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Value at `p` on a list of [position, value] stops, eased between stops. */
export function at(p: number, stops: [number, number][]) {
  if (p <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    if (p > stops[i][0]) continue;
    const t = (p - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]);
    return mix(stops[i - 1][1], stops[i][1], t * t * (3 - 2 * t));
  }
  return stops[stops.length - 1][1];
}

export function place(el: HTMLElement, x: number, y: number, scale: number, turn: number, opacity: number) {
  el.style.transform = `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${scale})`;
  el.style.opacity = String(opacity);
  el.style.visibility = opacity < 0.01 ? "hidden" : "visible";
}

/** Must match the media query around the pinned layouts in globals.css. Without it both sections are plain, still layouts. */
const LIVE = "(prefers-reduced-motion: no-preference) and (scripting: enabled)";

export type Frame = { p: number; W: number; H: number; phone: boolean };

/**
 * Calls `draw` with how far a tall section has scrolled past its pinned first child (0 to 1).
 * Scrolling stays native. Frames run only until the drawing has caught up with the page.
 */
export function useScrub(ref: RefObject<HTMLElement | null>, draw: (root: HTMLElement, f: Frame) => void) {
  const latest = useRef(draw);
  useEffect(() => { latest.current = draw; });
  useEffect(() => {
    const root = ref.current, pin = root?.firstElementChild as HTMLElement | null;
    if (!root || !pin) return;
    const live = window.matchMedia(LIVE);
    let raf = 0, now = -1, last = 0;
    const goal = () => clamp(-root.getBoundingClientRect().top / Math.max(1, root.offsetHeight - pin.offsetHeight));
    const frame = (t: number) => {
      const to = goal();
      const k = 1 - Math.exp(-(last ? Math.min(50, t - last) : 16) / 90); // same speed at 60 and 120 Hz
      last = t;
      now = now < 0 || Math.abs(to - now) < 0.0002 ? to : mix(now, to, k);
      latest.current(root, { p: now, W: pin.offsetWidth, H: pin.offsetHeight, phone: window.innerWidth <= 800 });
      if (now === to) { raf = 0; last = 0; } else raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!live.matches || raf) return;
      const r = root.getBoundingClientRect();
      // off screen: draw only if it has not reached its end position yet
      if ((r.bottom < 0 || r.top > window.innerHeight) && now === goal()) return;
      raf = requestAnimationFrame(frame);
    };
    const redraw = () => {
      if (live.matches) { now = -1; kick(); return; }
      cancelAnimationFrame(raf); raf = 0;
      root.style.removeProperty("background-color"); root.style.removeProperty("color");
      root.querySelectorAll<HTMLElement>("[data-s]").forEach((e) => { for (const k of ["transform", "opacity", "visibility", "z-index", "pointer-events"]) e.style.removeProperty(k); });
    };
    redraw();
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", redraw);
    live.addEventListener("change", redraw);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", kick); window.removeEventListener("resize", redraw); live.removeEventListener("change", redraw); };
  }, [ref]);
}

/** Scrolls the page to a point (0 to 1) inside a pinned section. */
export function jumpTo(root: HTMLElement | null, p: number) {
  const pin = root?.firstElementChild as HTMLElement | null;
  if (!root || !pin || !window.matchMedia(LIVE).matches) return;
  window.scrollTo({ top: root.getBoundingClientRect().top + window.scrollY + p * (root.offsetHeight - pin.offsetHeight) });
}
