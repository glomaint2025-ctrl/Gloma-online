"use client";

import { useState } from "react";

/** Copies the shop's public link. */
export default function CopyShop({ url }: { url: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setDone(true); window.setTimeout(() => setDone(false), 1800); } catch { window.prompt("Copy your shop link", url); }
  };
  return <button type="button" className="rh-btn rh-btn--line" onClick={copy}><span aria-live="polite">{done ? "Copied" : "Copy shop link"}</span></button>;
}
