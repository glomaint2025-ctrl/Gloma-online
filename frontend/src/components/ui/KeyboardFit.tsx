"use client";

import { useEffect } from "react";

/** Boxes that open a list or filter what is below them, so the room under them matters. */
const LISTS = '[role="combobox"], input[type="search"]';

/**
 * Phones draw their keyboard over the page without telling the page's layout. While it is open this sets
 * `data-kb` on <html>, with --vvh (height still visible), --vvt (its offset from the top) and --kb (keyboard height),
 * and lifts a search box up so its results are seen above the keyboard. Styles: "Phone keyboard" in globals.css.
 */
export default function KeyboardFit() {
  useEffect(() => {
    const vv = window.visualViewport, root = document.documentElement;
    if (!vv || !window.matchMedia("(pointer: coarse)").matches) return;
    let timer = 0, lifted: Element | null = null;
    const lift = () => {
      const el = document.activeElement;
      if (root.dataset.kb === undefined || !el?.matches(LISTS) || el === lifted) return;
      lifted = el;
      const box = el.getBoundingClientRect(), top = box.top - vv.offsetTop;
      // Already with room for a few results under it: leave the page where it is.
      if (top >= 0 && vv.height - top - box.height >= 230) return;
      window.scrollBy({ top: top - 24, behavior: "smooth" });
    };
    const fit = () => {
      const typing = document.activeElement?.matches("input, select, textarea, [contenteditable]");
      const kb = Math.round(window.innerHeight - vv.height);
      if (typing && vv.scale < 1.05 && kb > 120) {
        root.style.setProperty("--vvh", `${Math.round(vv.height)}px`);
        root.style.setProperty("--vvt", `${Math.max(0, Math.round(vv.offsetTop))}px`);
        root.style.setProperty("--kb", `${kb}px`);
        root.dataset.kb = "";
        window.clearTimeout(timer);
        timer = window.setTimeout(lift, 120); // after the keyboard has finished sliding in
      } else if (root.dataset.kb !== undefined) {
        delete root.dataset.kb;
        lifted = null;
      }
    };
    const focus = () => { lifted = null; window.clearTimeout(timer); timer = window.setTimeout(() => { fit(); }, 60); };
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    document.addEventListener("focusin", focus);
    document.addEventListener("focusout", focus);
    return () => {
      window.clearTimeout(timer);
      vv.removeEventListener("resize", fit);
      vv.removeEventListener("scroll", fit);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("focusout", focus);
      delete root.dataset.kb;
    };
  }, []);
  return null;
}
