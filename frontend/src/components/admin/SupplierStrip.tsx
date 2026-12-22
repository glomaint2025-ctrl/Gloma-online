"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icons";

export type StripSupplier = { key: string; name: string; count: number };

const initials = (n: string) => n.split(/\s+/).filter((w) => /^[A-Za-z0-9]/.test(w)).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
/** A steady colour per supplier, so the same supplier always looks the same. */
const hue = (n: string) => [...n].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
export const SupplierBadge = ({ name, size = 40 }: { name: string; size?: number }) => (
  <span className="ss2-av" style={{ width: size, height: size, ["--h" as string]: hue(name) }} aria-hidden="true">{initials(name)}</span>
);

/** Suppliers as a row of cards to pick from; "All suppliers" shows products grouped by supplier. Find one by typing when there are many. */
export default function SupplierStrip({ suppliers, value, onChange, total }: { suppliers: StripSupplier[]; value: string; onChange: (key: string) => void; total: number }) {
  const [find, setFind] = useState("");
  const words = find.toLowerCase().split(/\s+/).filter(Boolean);
  const list = suppliers.filter((s) => s.key === value || words.every((w) => s.name.toLowerCase().includes(w)));
  return (
    <section className="ss2" aria-label="Suppliers">
      <div className="ss2-head">
        <p><Icon id="truck" size={16} /> {suppliers.length} supplier{suppliers.length === 1 ? "" : "s"}</p>
        {suppliers.length > 6 && <label className="ss2-find"><Icon id="search" size={15} /><span className="sr-only">Find a supplier</span><input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a supplier" /></label>}
      </div>
      <div className="ss2-row" role="group" aria-label="Show products from">
        <button type="button" className="ss2-card ss2-card--all" aria-pressed={value === ""} onClick={() => onChange("")}>
          <span className="ss2-av ss2-av--all" aria-hidden="true"><Icon id="grid" size={18} /></span>
          <span><b>All suppliers</b><small>{total} product{total === 1 ? "" : "s"}, grouped</small></span>
        </button>
        {list.map((s, i) => (
          <button key={s.key} type="button" className="ss2-card" aria-pressed={value === s.key} onClick={() => onChange(value === s.key ? "" : s.key)} style={{ ["--i" as string]: i }}>
            <SupplierBadge name={s.name} />
            <span><b>{s.name}</b><small>{s.count} product{s.count === 1 ? "" : "s"}</small></span>
            {value === s.key && <Icon id="check" size={16} />}
          </button>
        ))}
        {list.length === 0 && <p className="ss2-none">No supplier matches “{find}”.</p>}
      </div>
    </section>
  );
}

/** Items split by supplier, in the order of the supplier list (biggest first). */
export function groupBy<T>(items: T[], key: (t: T) => string, name: (t: T) => string) {
  const m = new Map<string, { key: string; name: string; items: T[] }>();
  for (const it of items) { const k = key(it); if (!m.has(k)) m.set(k, { key: k, name: name(it), items: [] }); m.get(k)!.items.push(it); }
  return [...m.values()].sort((a, b) => b.items.length - a.items.length || a.name.localeCompare(b.name));
}

export function GroupHead({ name, count, onOnly }: { name: string; count: number; onOnly: () => void }) {
  return (
    <header className="ss2-group">
      <SupplierBadge name={name} size={36} />
      <h2>{name}</h2>
      <span className="ss2-group__n">{count} product{count === 1 ? "" : "s"}</span>
      <button type="button" onClick={onOnly}>Show only these <Icon id="arrowLeft" size={14} /></button>
    </header>
  );
}
