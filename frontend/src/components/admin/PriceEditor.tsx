"use client";

import { useState } from "react";
import { lkr } from "./money";

type Variant = { id: string; sku: string; optionLabel: string; costCents: number; recommendedCents: number | null; minPriceCents: number | null; smartCents: number | null; originalCents: number | null };

const rupees = (c: number | null) => (c == null ? "" : String(c / 100));
/** What was typed, in cents; null when empty or not a price. The server checks every price again. */
const cents = (s: string) => {
  const t = s.replace(/[,\s]/g, "");
  return /^\d+(\.\d{1,2})?$/.test(t) ? Math.round(Number(t) * 100) : null;
};

function VariantPrices({ v, single }: { v: Variant; single: boolean }) {
  const [smart, setSmart] = useState(rupees(v.smartCents));
  const [retail, setRetail] = useState(rupees(v.recommendedCents));
  const [original, setOriginal] = useState(rupees(v.originalCents));
  const s = cents(smart), r = cents(retail), o = cents(original);
  const ours = s === null ? null : s - v.costCents;
  const theirs = s === null || r === null ? null : r - s;
  const warning = ours !== null && ours < 0 ? "The company price is below the supplier price."
    : theirs !== null && theirs < 0 ? "The retail price is below the company price, so resellers would lose money."
      : o !== null && r !== null && o < r ? "The original price is lower than the retail price. Type the old, higher price, or leave it empty."
        : theirs === 0 ? "Resellers earn nothing at these prices. Make the retail price higher than the company price." : null;
  const pct = (part: number) => `${(part / r!) * 100}%`;
  const field = (key: string, label: string, name: string, value: string, set: (x: string) => void, hint: string, required = false) => (
    <div className="pe__field">
      <label htmlFor={`${key}-${v.id}`}>{label}</label>
      <span className="pe__input"><span aria-hidden="true">Rs</span>
        <input id={`${key}-${v.id}`} name={`${name}_${v.id}`} inputMode="decimal" autoComplete="off" required={required} value={value} onChange={(e) => set(e.target.value)} aria-describedby={`${key}h-${v.id}`} /></span>
      <small id={`${key}h-${v.id}`}>{hint}</small>
    </div>
  );
  return (
    <fieldset className="pe">
      <legend>{v.optionLabel || (single ? "One option" : "Standard")} <span className="mono">{v.sku}</span></legend>
      <p className="pe__cost">Supplier price <b className="mono">{lkr(v.costCents)}</b>{v.minPriceCents != null && <> · lowest allowed <b className="mono">{lkr(v.minPriceCents)}</b></>}</p>
      <div className="pe__fields">
        {field("sm", "Company price", "smart", smart, setSmart, "What resellers pay", true)}
        {field("rt", "Retail price", "retail", retail, setRetail, "What shoppers pay")}
        {field("og", "Original price", "original", original, setOriginal, "Old price before a discount. Empty if there is none.")}
      </div>
      {r !== null && r > 0 && ours !== null && theirs !== null && ours >= 0 && theirs >= 0 && (
        <div className="pe__bar" aria-hidden="true"><i style={{ width: pct(v.costCents) }} /><i style={{ width: pct(ours) }} /><i style={{ width: pct(theirs) }} /></div>
      )}
      <dl className="pe__split">
        <div><dt>Supplier</dt><dd className="mono">{lkr(v.costCents)}</dd></div>
        <div><dt>Gloma Online margin</dt><dd className="mono" data-bad={ours !== null && ours < 0}>{ours === null ? "—" : lkr(ours)}</dd></div>
        <div><dt>Reseller profit</dt><dd className="mono" data-bad={theirs !== null && theirs < 0}>{theirs === null ? "—" : lkr(theirs)}</dd></div>
      </dl>
      {warning && <p className="pe__warn" role="status">{warning}</p>}
    </fieldset>
  );
}

/** Company, retail and original price for each active option, with the margins worked out while typing. */
export default function PriceEditor({ variants }: { variants: Variant[] }) {
  return <div className="pe-list">{variants.map((v) => <VariantPrices key={v.id} v={v} single={variants.length === 1} />)}</div>;
}
