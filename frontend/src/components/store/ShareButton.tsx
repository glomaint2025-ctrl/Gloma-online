"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icons";

/** One Share button for shoppers: opens the device's own share sheet, or copies the link where there isn't one. */
export default function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = window.location.origin + window.location.pathname;
    if (typeof navigator.share === "function") {
      try { await navigator.share({ title, url }); /* no text: "Copy" in a Mac's share menu puts it on the end of the link and breaks it */ return; } catch (e) {
        if (e instanceof Error && e.name === "AbortError") return; // closed without sharing
      }
    }
    try { await navigator.clipboard.writeText(url); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { window.prompt("Copy this link", url); }
  };
  return (
    <button type="button" className="s-sharebtn" onClick={share} data-done={copied}>
      <Icon id={copied ? "check" : "share"} size={17} /> <span aria-live="polite">{copied ? "Link copied" : "Share"}</span>
    </button>
  );
}
