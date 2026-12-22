"use client";

import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icons";
import { smarttimeStockAction } from "@/server/admin/actions";
import { ActionForm, FieldError } from "./ActionForm";
import { lkr } from "./money";
import SupplierStrip, { GroupHead, groupBy } from "./SupplierStrip";

export type CatalogueItem = {
  id: string; name: string; supplierId: string; supplier: string; category: string | null; text: string;
  cover: { id: string; width: number; height: number; tint: string | null } | null;
  retail: number | null; company: number | null; cost: number;
  supplierStock: number; ourStock: number;
  variants: { id: string; label: string; ours: number }[];
};
type Stock = "all" | "in" | "low" | "out" | "smarttime";
type Sort = "new" | "name" | "margin" | "price" | "stock";
export type CatalogueFilters = { q: string; supplier: string; stock: Stock };

const price = (c: number | null) => (c === null ? "Not set" : lkr(c));
const total = (p: CatalogueItem) => p.supplierStock + p.ourStock;
const margin = (p: CatalogueItem) => (p.company === null ? null : p.company - p.cost);
const SORTS: [Sort, string][] = [["new", "Newest"], ["name", "Name A–Z"], ["margin", "Highest margin"], ["price", "Lowest retail price"], ["stock", "Lowest stock"]];

function StockTag({ p, low }: { p: CatalogueItem; low: number }) {
  const n = total(p);
  return <span className="gx-tag" data-tone={n <= 0 ? "bad" : n <= low ? "warn" : "ok"}>{n <= 0 ? "Out of stock" : n <= low ? `Low: ${n} left` : `${n} in stock`}</span>;
}

function StockForm({ p }: { p: CatalogueItem }) {
  return (
    <details className="gx-stock">
      <summary><Icon id="box" size={16} />Update warehouse stock<Icon id="chevron" size={16} /></summary>
      <ActionForm action={smarttimeStockAction} className="gx-stock__form" reset>
        {p.variants.length > 1 ? (
          <select name="variantId" aria-label="Option">{p.variants.map((v) => <option key={v.id} value={v.id}>{v.label} (have {v.ours})</option>)}</select>
        ) : <input type="hidden" name="variantId" value={p.variants[0].id} />}
        <div className="gx-stock__row">
          <select name="dir" aria-label="Add or take off" defaultValue="in"><option value="in">Goods in (+)</option><option value="out">Take off (−)</option></select>
          <input name="qty" inputMode="numeric" placeholder="Qty" aria-label="Quantity" />
        </div>
        <FieldError name="qty" />
        <input name="note" maxLength={200} placeholder="Note (needed when taking off)" aria-label="Note" />
        <FieldError name="note" />
        <button className="p-btn p-btn--sm" type="submit">Save stock</button>
      </ActionForm>
    </details>
  );
}

/** Admin > Catalogue: filters as you type, stock shortcuts, sorting, and cards or a compact table. */
export default function CatalogueBrowser({ items, suppliers, canStock, low, initial }: {
  items: CatalogueItem[]; suppliers: { id: string; name: string }[]; canStock: boolean; low: number; initial: CatalogueFilters;
}) {
  const [q, setQ] = useState(initial.q);
  const [supplier, setSupplier] = useState(initial.supplier);
  const [stock, setStock] = useState<Stock>(initial.stock);
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState<Sort>("new");
  const [view, setView] = useState<"cards" | "table">("cards");
  const query = useDeferredValue(q);

  useEffect(() => { try { if (localStorage.getItem("gx-catalogue-view") === "table") setView("table"); } catch { /* private mode */ } }, []);
  const pickView = (v: "cards" | "table") => { setView(v); try { localStorage.setItem("gx-catalogue-view", v); } catch { /* private mode */ } };
  // Keep the filters in the address, so the page can be reloaded or shared as it is.
  useEffect(() => {
    const s = new URLSearchParams();
    if (query.trim()) s.set("q", query.trim());
    if (supplier) s.set("supplier", supplier);
    if (stock !== "all") s.set("stock", stock);
    const next = s.size ? `?${s}` : "";
    if (next !== window.location.search) window.history.replaceState(null, "", window.location.pathname + next);
  }, [query, supplier, stock]);

  const categories = useMemo(() => [...new Set(items.map((p) => p.category).filter((c): c is string => !!c))].sort(), [items]);
  // Everything but the stock filter, so each stock button can show how many it would leave.
  const matching = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return items.filter((p) => (!supplier || p.supplierId === supplier) && (!category || p.category === category) && words.every((w) => p.text.includes(w)));
  }, [items, query, supplier, category]);
  const CHIPS: [Stock, string, (p: CatalogueItem) => boolean][] = [
    ["all", "All", () => true], ["in", "In stock", (p) => total(p) > 0], ["low", "Low stock", (p) => total(p) > 0 && total(p) <= low],
    ["out", "Out of stock", (p) => total(p) <= 0], ["smarttime", "In our warehouse", (p) => p.variants.some((v) => v.ours > 0)],
  ];
  const shown = matching.filter(CHIPS.find(([k]) => k === stock)![2]);
  const last = Number.MAX_SAFE_INTEGER;
  if (sort === "name") shown.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === "margin") shown.sort((a, b) => (margin(b) ?? -last) - (margin(a) ?? -last));
  if (sort === "price") shown.sort((a, b) => (a.retail ?? last) - (b.retail ?? last));
  if (sort === "stock") shown.sort((a, b) => total(a) - total(b));
  const filtered = !!(q || supplier || category || stock !== "all");
  const card = (p: CatalogueItem) => {
    const m = margin(p);
    return (
      <li key={p.id} className="gx-card">
        <div className="gx-card__img" style={{ background: p.cover?.tint ?? undefined }}>
          {p.cover ? <img src={`/media/products/${p.cover.id}-sm.webp`} alt="" width={p.cover.width} height={p.cover.height} loading="lazy" /> : <Icon id="camera" size={28} />}
          <StockTag p={p} low={low} />
        </div>
        <div className="gx-card__body">
          <p className="gx-card__meta">{p.category ?? "No category"} · {p.supplier}</p>
          <h2 className="gx-card__name"><Link href={`/admin/products/${p.id}`}>{p.name}</Link></h2>
          <p className="gx-card__price"><b>{price(p.retail)}</b>{m !== null && <span className="gx-gain">{lkr(m)} margin</span>}</p>
          <dl className="gx-card__cells">
            <div><dt>Supplier price</dt><dd>{lkr(p.cost)}</dd></div>
            <div><dt>Company price</dt><dd>{price(p.company)}</dd></div>
            <div><dt>Supplier stock</dt><dd>{p.supplierStock}</dd></div>
            <div><dt>Our warehouse</dt><dd>{p.ourStock}</dd></div>
          </dl>
          {p.variants.length > 1 && <p className="gx-card__note">{p.variants.length} options; prices are for the cheapest.</p>}
        </div>
        {canStock && <StockForm p={p} />}
      </li>
    );
  };
  const clear = () => { setQ(""); setSupplier(""); setCategory(""); setStock("all"); };

  return (
    <>
      {suppliers.length > 1 && <SupplierStrip total={items.length} value={supplier} onChange={setSupplier}
        suppliers={suppliers.map((x) => ({ key: x.id, name: x.name, count: items.filter((p) => p.supplierId === x.id).length })).filter((x) => x.count > 0 || x.key === supplier).sort((a, b) => b.count - a.count)} />}
      <div className="gx-bar">
        <div className="gx-filters" role="search" aria-label="Filter products">
          <label className="gx-search"><Icon id="search" size={18} /><span className="sr-only">Search products</span>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, brand, category" /></label>
          <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}><option value="">All categories</option>{categories.map((c) => <option key={c}>{c}</option>)}</select>
          <select aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>{SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </div>
        <div className="gx-chips">
          <div role="group" aria-label="Stock">
            {CHIPS.map(([k, l, test]) => <button key={k} type="button" aria-pressed={stock === k} onClick={() => setStock(k)}>{l}<span>{matching.filter(test).length}</span></button>)}
          </div>
          <div className="gx-seg" role="group" aria-label="View">
            <button type="button" aria-pressed={view === "cards"} onClick={() => pickView("cards")}><Icon id="grid" size={15} />Cards</button>
            <button type="button" aria-pressed={view === "table"} onClick={() => pickView("table")}><Icon id="receipt" size={15} />Table</button>
          </div>
        </div>
      </div>
      <p className="gx-count" role="status">{shown.length} of {items.length} product{items.length === 1 ? "" : "s"}{filtered && <button type="button" onClick={clear}>Clear filters</button>}</p>

      {shown.length === 0 ? <div className="p-empty">{items.length ? "No products match these filters." : "No approved products yet."}</div> : view === "cards" ? (supplier ? (
        <ul className="gx-grid">{shown.map(card)}</ul>
      ) : groupBy(shown, (p) => p.supplierId, (p) => p.supplier).map((g) => (
        <section key={g.key} className="ss2-sec">
          <GroupHead name={g.name} count={g.items.length} onOnly={() => { setSupplier(g.key); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
          <ul className="gx-grid">{g.items.map(card)}</ul>
        </section>
      ))) : (
        <div className="p-scroll"><table className="p-table">
          <thead><tr><th>Product</th><th>Supplier</th><th className="num">Retail</th><th className="num">Company</th><th className="num">Supplier price</th><th className="num">Margin</th><th>Stock</th></tr></thead>
          <tbody>{shown.map((p) => {
            const m = margin(p);
            return (
              <tr key={p.id}>
                <td><span className="gx-cell">{p.cover ? <img className="p-thumb" src={`/media/products/${p.cover.id}-sm.webp`} alt="" width={44} height={44} loading="lazy" /> : <span className="p-thumb" />}<span><Link href={`/admin/products/${p.id}`}>{p.name}</Link><span className="o-sub">{p.category ?? "No category"}</span></span></span></td>
                <td>{p.supplier}</td><td className="num mono">{price(p.retail)}</td><td className="num mono">{price(p.company)}</td><td className="num mono">{lkr(p.cost)}</td>
                <td className="num mono">{m === null ? "—" : lkr(m)}</td>
                <td><StockTag p={p} low={low} /><span className="o-sub">{p.ourStock} in our warehouse</span></td>
              </tr>
            );
          })}</tbody>
        </table></div>
      )}
    </>
  );
}
