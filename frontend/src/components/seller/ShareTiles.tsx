"use client";

import { useEffect, useState } from "react";
import { Icon, WhatsApp } from "@/components/ui/Icons";

/** A reseller's link with a copy button, and one tile for each place to share it. */
export default function ShareTiles({ url, text, label }: { url: string; text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  // The phone's own share sheet (Instagram, TikTok, Messenger, …); set after mount to match the server render.
  const [canShare, setCanShare] = useState(false);
  useEffect(() => { setCanShare(typeof navigator.share === "function"); }, []);
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); window.setTimeout(() => setCopied(false), 1800); } catch { window.prompt("Copy this link", url); }
  };
  const u = encodeURIComponent(url), t = encodeURIComponent(text);
  return (
    <div className="sh">
      <div className="sh__link">
        <Icon id="link" size={17} />
        <input readOnly value={url} aria-label={label} onFocus={(e) => e.currentTarget.select()} />
        <button type="button" onClick={copy} data-done={copied}><Icon id={copied ? "check" : "copy"} size={15} /> <span aria-live="polite">{copied ? "Copied" : "Copy"}</span></button>
      </div>
      <div className="sh__tiles">
        <a href={`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`} target="_blank" rel="noopener noreferrer"><i style={{ background: "#168a4b" }}><WhatsApp size={20} /></i>WhatsApp</a>
        <a href={`https://www.facebook.com/sharer/sharer.php?u=${u}`} target="_blank" rel="noopener noreferrer"><i style={{ background: "#1f5bd8" }}><Icon id="facebook" size={19} /></i>Facebook</a>
        <a href={`https://t.me/share/url?url=${u}&text=${t}`} target="_blank" rel="noopener noreferrer"><i style={{ background: "#1c7fb5" }}><Icon id="plane" size={19} /></i>Telegram</a>
        {canShare && <button type="button" onClick={() => { navigator.share({ title: text, text, url }).catch(() => {}); }}><i style={{ background: "var(--ink)" }}><Icon id="share" size={18} /></i>More</button>}
      </div>
    </div>
  );
}
