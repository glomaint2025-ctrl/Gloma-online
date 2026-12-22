"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icons";

export type ListingCard = { id: string; search: string; attention: boolean; card: React.ReactNode };

/** The reseller's product cards, with a search box and an All / Needs attention switch. */
export default function ListingGrid({ items }: { items: ListingCard[] }) {
  const [q, setQ] = useState("");
  const [only, setOnly] = useState(false);
  const attention = items.filter((i) => i.attention).length;
  const attentionOnly = only && attention > 0; // the last problem was fixed: back to everything
  const words = q.trim().toLowerCase();
  const shown = items.filter((i) => (!attentionOnly || i.attention) && i.search.toLowerCase().includes(words));
  return (
    <>
      {(items.length > 4 || attention > 0) && (
        <div className="mp-bar">
          <label className="gx-search"><Icon id="search" size={18} /><span className="sr-only">Search my products</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search my products" /></label>
          {attention > 0 && (
            <div className="src-seg" role="group" aria-label="Show">
              <button type="button" aria-pressed={!attentionOnly} onClick={() => setOnly(false)}>All ({items.length})</button>
              <button type="button" aria-pressed={attentionOnly} onClick={() => setOnly(true)}>Needs attention ({attention})</button>
            </div>
          )}
        </div>
      )}
      <p className="sr-only" aria-live="polite">{shown.length} products</p>
      {shown.length ? <ul className="mp-grid">{shown.map((i) => i.card)}</ul> : <div className="s-empty"><h2>Nothing matches</h2><p>Try another word.</p></div>}
    </>
  );
}
