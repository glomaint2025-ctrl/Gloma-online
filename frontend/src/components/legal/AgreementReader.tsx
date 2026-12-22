"use client";

import { useRef, useState } from "react";
import { LEGAL, type LegalSlug } from "@/content/legal";
import { Icon } from "@/components/ui/Icons";
import LegalBody from "./LegalBody";

/**
 * The agreements, readable right in the sign-up form before the person ticks "I agree".
 * Tabs switch documents; a bar shows how far through the open one they have read, and a tick marks ones read to the end.
 */
export default function AgreementReader({ slugs }: { slugs: LegalSlug[] }) {
  const [on, setOn] = useState(0);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const box = useRef<HTMLDivElement>(null);
  const slug = slugs[on];
  const track = () => {
    const el = box.current; if (!el) return;
    const max = el.scrollHeight - el.clientHeight;
    const pct = max <= 0 ? 100 : Math.min(100, Math.round((el.scrollTop / max) * 100));
    setProgress((o) => (pct > (o[slug] ?? 0) ? { ...o, [slug]: pct } : o));
  };
  const pick = (n: number) => { setOn(n); box.current?.scrollTo({ top: 0 }); };
  return (
    <div className="ar">
      <div className="ar-tabs" role="tablist" aria-label="Agreements">
        {slugs.map((s, n) => (
          <button key={s} type="button" role="tab" id={`ar-t-${s}`} aria-selected={n === on} aria-controls="ar-panel" onClick={() => pick(n)}>
            {(progress[s] ?? 0) >= 98 && <Icon id="check" size={14} />}{LEGAL[s].short}
          </button>
        ))}
      </div>
      <div className="ar-bar" aria-hidden="true"><span style={{ width: `${progress[slug] ?? 0}%` }} /></div>
      <div ref={box} id="ar-panel" role="tabpanel" aria-labelledby={`ar-t-${slug}`} tabIndex={0} className="ar-box" onScroll={track}>
        <h3>{LEGAL[slug].title}</h3>
        <LegalBody key={slug} doc={LEGAL[slug]} idPrefix={`ar-${slug}-`} />
      </div>
      <p className="ar-foot"><Icon id="sparkle" size={14} /> Scroll to read. <a href={`/${slug}`} target="_blank" rel="noopener">Open in a new tab</a></p>
    </div>
  );
}
