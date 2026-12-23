"use client";

import { useState } from "react";
import { ActionForm } from "@/components/admin/ActionForm";
import { Icon } from "@/components/ui/Icons";
import { adjustStockAction } from "@/server/inventory/actions";

type Item = { id: string; sku: string; name: string; option: string; photo: string | null; stock: { warehouseId: string; onHand: number; reserved: number }[] };
type Warehouse = { id: string; code: string; name: string };
const ADD = [["receipt", "Stock received"], ["opening", "Opening stock"], ["adjustment", "Count adjustment"], ["correction", "Correction"]];
const REMOVE = [["damage", "Damaged / lost"], ["adjustment", "Count adjustment"], ["correction", "Correction"]];

function Row({ item, warehouses, canManage }: { item: Item; warehouses: Warehouse[]; canManage: boolean }) {
  const [wh, setWh] = useState(() => [...item.stock].sort((a, b) => b.onHand - a.onHand)[0].warehouseId); // where most of it is
  const [typed, setTyped] = useState<string | null>(null); // the new count, until it is saved
  const [saved, setSaved] = useState("");
  const total = item.stock.reduce((n, s) => n + s.onHand, 0), kept = item.stock.reduce((n, s) => n + s.reserved, 0);
  const now = item.stock.find((s) => s.warehouseId === wh)?.onHand ?? 0;
  const next = typed === null || typed === "" ? now : Number(typed);
  const delta = next - now;
  const set = (n: number) => { setSaved(""); setTyped(String(Math.max(0, n))); };
  // Saved: the row goes back to rest and says what is on hand now. (The form itself is gone by then.)
  const save: typeof adjustStockAction = async (state, fd) => {
    const r = await adjustStockAction(state, fd);
    if (r.done && !r.error) { setTyped(null); setSaved(r.code ?? ""); }
    return r;
  };
  const label = item.option ? `${item.name}, ${item.option}` : item.name;
  const left = total - kept;
  return (
    <li data-low={left <= 5 || undefined}>
      {item.photo ? <img src={`/media/products/${item.photo}-sm.webp`} alt="" width={64} height={64} loading="lazy" /> : <span className="rh-ph0"><Icon id="box" size={20} /></span>}
      <div>
        <b>{item.name}</b>
        <small>{item.option ? `${item.option} · ${item.sku}` : item.sku}</small>
        <i style={{ ["--w" as string]: Math.min(1, Math.max(0, left) / 40) }} />
        <small><span>{left <= 0 ? "Sold out" : left <= 5 ? "Running low" : "Enough stock"}</span>{kept > 0 && <span className="rh-dotted">{`${kept} kept for orders`}</span>}</small>
        {warehouses.length > 1 && (
          <div className="rh-wh" role="group" aria-label="Warehouse">
            {item.stock.map((s) => { const w = warehouses.find((x) => x.id === s.warehouseId)!; return <button key={w.id} type="button" title={w.name} aria-pressed={w.id === wh} onClick={() => { setWh(w.id); setTyped(null); setSaved(""); }}>{w.code} <b>{s.onHand}</b></button>; })}
          </div>
        )}
      </div>
      {canManage ? (
        <div className="rh-count">
          <button type="button" onClick={() => set(next - 1)} disabled={next <= 0} aria-label={`One less ${label}`}><Icon id="minus" size={18} /></button>
          <input inputMode="numeric" value={typed ?? String(now)} onChange={(e) => { setSaved(""); setTyped(e.target.value.replace(/\D/g, "").slice(0, 6)); }} aria-label={`Stock of ${label}`} />
          <button type="button" onClick={() => set(next + 1)} aria-label={`One more ${label}`}><Icon id="plus" size={18} /></button>
        </div>
      ) : <b>{total}</b>}
      {saved && <p className="rh-count__ok" role="status">{saved}</p>}
      {canManage && delta !== 0 && (
        <ActionForm action={save} className="rh-count__form" key={String(delta > 0)}>
          <input type="hidden" name="variantId" value={item.id} />
          <input type="hidden" name="direction" value={delta > 0 ? "add" : "remove"} />
          <input type="hidden" name="quantity" value={Math.abs(delta)} />
          <p>{delta > 0 ? `Add ${delta}` : `Remove ${-delta}`}</p>
          <input type="hidden" name="warehouseId" value={wh} />
          <label>Reason<select name="reason">{(delta > 0 ? ADD : REMOVE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label>Note<input name="note" maxLength={300} placeholder={delta > 0 ? "Not needed for stock received" : "What happened?"} /></label>
          <div className="rh-acts"><button className="rh-btn rh-btn--ink rh-btn--sm" type="submit">Save</button><button className="rh-btn rh-btn--line rh-btn--sm" type="button" onClick={() => setTyped(null)}>Cancel</button></div>
        </ActionForm>
      )}
    </li>
  );
}

/** Stock on hand, one row per product option: change the number, say why, save. */
export default function StockList({ items, warehouses, canManage }: { items: Item[]; warehouses: Warehouse[]; canManage: boolean }) {
  const [q, setQ] = useState("");
  const [all, setAll] = useState(false);
  const words = q.trim().toLowerCase();
  const shown = words ? items.filter((i) => `${i.name} ${i.option} ${i.sku}`.toLowerCase().includes(words)) : items;
  return (
    <>
      {items.length > 6 && <label className="gx-search rh-find"><Icon id="search" size={17} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Product name or SKU" aria-label="Product name or SKU" /></label>}
      {shown.length === 0 ? <p className="rh-none">Nothing matches.</p> : <ul className="rh-lvl rh-lvl--stock">{(all || words ? shown : shown.slice(0, 12)).map((i) => <Row key={i.id} item={i} warehouses={warehouses} canManage={canManage} />)}</ul>}
      {!all && !words && items.length > 12 && <button className="rh-btn rh-btn--line rh-lvl__all" type="button" onClick={() => setAll(true)}>{`Show all ${items.length}`}</button>}
    </>
  );
}
