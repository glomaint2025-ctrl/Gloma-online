"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icons";

/** The shop's public link with a copy button. */
export default function CopyLink({ url, label }: { url: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="rv-link">
      <Icon id="link" size={16} />
      <a href={url} target="_blank" rel="noopener noreferrer">{label}</a>
      <button type="button" data-done={done} onClick={() => navigator.clipboard?.writeText(url).then(() => { setDone(true); window.setTimeout(() => setDone(false), 1800); }).catch(() => window.prompt("Copy your shop link", url))}>
        <Icon id={done ? "check" : "copy"} size={15} /><span aria-live="polite">{done ? "Copied" : "Copy link"}</span>
      </button>
    </div>
  );
}
