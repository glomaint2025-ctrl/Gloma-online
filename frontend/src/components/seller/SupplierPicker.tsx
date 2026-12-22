"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icons";
import { rs } from "@/store/item";
import SaveSupplier from "./SaveSupplier";

export type PickSupplier = { id: string; name: string; count: number; inStock: number; bestEarnCents: number | null; pics: string[]; href: string };

const n = (k: number) => `${k} product${k === 1 ? "" : "s"}`;

/** The catalogue's suppliers: find one by name, keep favourites, and tap one to see only its products. */
export default function SupplierPicker({ suppliers, current, allHref, total, shopId, saved: savedIds }: {
  suppliers: PickSupplier[]; current: string | null; allHref: string; total: number; shopId: string | null; saved: string[];
}) {
  const [q, setQ] = useState("");
  const [only, setOnly] = useState(false);
  const [saved, setSaved] = useState(() => new Set(savedIds));
  useEffect(() => setSaved(new Set(savedIds)), [savedIds]);
  const mark = (id: string, on: boolean) => setSaved((s) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; });

  const shown = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return suppliers
      .filter((s) => (!only || saved.has(s.id)) && words.every((w) => s.name.toLowerCase().includes(w)))
      .sort((a, b) => Number(saved.has(b.id)) - Number(saved.has(a.id))); // saved first; otherwise the order given
  }, [suppliers, q, only, saved]);
  const searching = !!q.trim();

  return (
    <section className="ss" aria-labelledby="ss-h">
      <div className="ss-top">
        <div>
          <h2 id="ss-h">Suppliers</h2>
          <p>{suppliers.length} supplier{suppliers.length === 1 ? "" : "s"}{shopId && <> · {saved.size} saved</>}</p>
        </div>
        <label className="ss-search">
          <Icon id="search" size={17} /><span className="sr-only">Search suppliers</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search suppliers" autoComplete="off" />
          {searching && <button type="button" onClick={() => setQ("")} aria-label="Clear supplier search"><Icon id="close" size={15} /></button>}
        </label>
        {shopId && (
          <div className="ss-tabs" role="group" aria-label="Show">
            <button type="button" aria-pressed={!only} onClick={() => setOnly(false)}>All</button>
            <button type="button" aria-pressed={only} onClick={() => setOnly(true)}><Icon id="star" size={14} /> Saved <span>{saved.size}</span></button>
          </div>
        )}
      </div>

      <ul className="ss-list" aria-live="polite">
        {!only && !searching && (
          <li className="ss-card ss-card--all">
            <Link href={allHref} aria-current={!current ? "true" : undefined} scroll={false}>
              <span className="ss-card__mark"><Icon id="grid" size={20} /></span>
              <span className="ss-card__text"><b>All suppliers</b><small>{n(total)}</small></span>
            </Link>
          </li>
        )}
        {shown.map((s) => (
          <li key={s.id} className="ss-card" data-saved={saved.has(s.id)}>
            <Link href={s.href} aria-current={current === s.id ? "true" : undefined} scroll={false}>
              <span className="ss-card__mark">{s.name.slice(0, 1).toUpperCase()}</span>
              <span className="ss-card__text">
                <b>{s.name}</b>
                <small>{n(s.count)}{s.inStock < s.count && <> · {s.inStock} in stock</>}</small>
                {s.bestEarnCents ? <em>Earn up to {rs(s.bestEarnCents / 100)}</em> : null}
              </span>
              {s.pics.length > 0 && <span className="ss-card__pics" aria-hidden="true">{s.pics.map((src) => <img key={src} src={src} alt="" width={36} height={36} loading="lazy" />)}</span>}
            </Link>
            {shopId && <SaveSupplier shopId={shopId} id={s.id} name={s.name} saved={saved.has(s.id)} onChange={(on) => mark(s.id, on)} />}
          </li>
        ))}
        {shown.length === 0 && (
          <li className="ss-none">
            <Icon id={only && !searching ? "star" : "search"} size={22} />
            <p>{only && !searching
              ? <>No saved suppliers yet. Tap the <b>star</b> on a supplier to keep it here.</>
              : <>No supplier matches “{q.trim()}”.</>}</p>
            {(searching || only) && <button type="button" onClick={() => { setQ(""); setOnly(false); }}>Show all suppliers</button>}
          </li>
        )}
      </ul>
    </section>
  );
}
