"use client";

import Link from "next/link";
import { use, useRef } from "react";
import { DictContext } from "@/i18n/context";
import { tr } from "@/i18n/translate";
import Logo from "@/components/ui/Logo";
import BgVideo from "@/components/ui/BgVideo";
import { Icon } from "@/components/ui/Icons";
import { authScenes, type AuthScene } from "@/config/site";

/**
 * The left side of the sign-in and sign-up pages: looping footage with a pause button,
 * a light that follows the pointer, gentle depth as the pointer moves, and the words coming in one by one.
 */
export default function AuthArt({ title, points, scene = "seller" }: { title: string; points: string[]; scene?: AuthScene }) {
  const ref = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const move = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return; // touch screens keep it still
    const el = ref.current; if (!el) return;
    const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      el.style.setProperty("--mx", (x * 2 - 1).toFixed(3)); el.style.setProperty("--my", (y * 2 - 1).toFixed(3));
      el.style.setProperty("--px", `${(x * 100).toFixed(1)}%`); el.style.setProperty("--py", `${(y * 100).toFixed(1)}%`);
      el.dataset.lit = "true";
    });
  };
  const leave = () => {
    const el = ref.current; if (!el) return;
    cancelAnimationFrame(frame.current);
    el.style.setProperty("--mx", "0"); el.style.setProperty("--my", "0"); delete el.dataset.lit;
  };
  const words = tr(use(DictContext), title).split(" "); // translated before it is cut into words
  return (
    <div className="s-auth__art aa" ref={ref} onPointerMove={move} onPointerLeave={leave}>
      <div className="aa__media"><BgVideo key={scene} clip={authScenes[scene]} eager priority /></div>
      <div className="aa__shade" aria-hidden="true" />
      <div className="aa__spot" aria-hidden="true" />
      <div className="aa__orb" aria-hidden="true" />
      <Link href="/" className="aa__logo" aria-label="Gloma Online home"><Logo tone="light" /></Link>
      <div className="aa__copy">
        <h2 aria-label={title}>{words.map((w, i) => <span key={i} aria-hidden="true" style={{ ["--i" as string]: i }}>{w}{i < words.length - 1 ? " " : ""}</span>)}</h2>
        <ul>
          {points.map((p, i) => (
            <li key={p} style={{ ["--i" as string]: i + words.length }}>
              <span className="aa__tick"><Icon id="check" size={15} /></span>{p}
            </li>
          ))}
        </ul>
      </div>
      <span className="aa__foot">Gloma Online · Shop for everyone</span>
    </div>
  );
}
