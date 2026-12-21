"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icons";
import ShareTiles from "./ShareTiles";

/** What a reseller uses to promote one product: their shop link, places to share it, the description and photos. */
export default function ShareTools({ url, text, description, photos }: { url: string; text: string; description: string; photos: string[] }) {
  const [copied, setCopied] = useState(false);
  return (
    <details className="lp-share">
      <summary><Icon id="share" size={16} /> Share and promote <Icon id="chevron" size={16} className="lp-share__chev" /></summary>
      <div className="lp-share__body">
        <ShareTiles url={url} text={text} label="Product link in your shop" />
        <div className="lp-share__kit">
          <button type="button" className="s-btn s-btn--sm s-btn--line" onClick={() => { navigator.clipboard?.writeText(description).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1800); }).catch(() => {}); }}>
            <Icon id={copied ? "check" : "copy"} size={14} /> {copied ? "Copied" : "Copy description"}
          </button>
          {photos.length > 0 && (
            <div className="lp-share__photos" role="group" aria-label="Download photos">
              {photos.map((p, i) => (
                <a key={p} href={`${p}?download=1`} download aria-label={`Download photo ${i + 1}`} title={`Download photo ${i + 1}`}><img src={`${p}-sm.webp`} alt="" width={44} height={44} loading="lazy" /></a>
              ))}
            </div>
          )}
        </div>
      </div>
    </details>
  );
}
