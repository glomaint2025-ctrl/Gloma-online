"use client";

import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icons";
import { lkr } from "./money";
import SupplierStrip, { GroupHead, groupBy } from "./SupplierStrip";

export type GalleryItem = {
  id: string; name: string; supplier: string; category: string | null; text: string; when: string | null;
  cover: { id: string; width: number; height: number; tint: string | null } | null;
  options: number; stock: number; cost: number | null; company: number | null; retail: number | null;
};
const LOW = 5;
const price = (c: number | null) => (c === null ? "Not set" : lkr(c));
const names = (a: (string | null)[]) => [...new Set(a.filter((x): x is string => !!x))].sort((x, y) => x.localeCompare(y));

/** Products as photo cards; the whole card opens the product. Search and filters work as you type. */
export default function ProductGallery({ items }: { items: GalleryItem[] }) {
  const [q, setQ] = useState("");
  const [supplier, setSupplier] = useState("");
  const [category, setCategory] = useState("");
  const query = useDeferredValue(q);
  const suppliers = useMemo(() => names(items.map((p) => p.supplier)), [items]);
  const categories = useMemo(() => names(items.map((p) => p.category)), [items]);
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = items.filter((p) => (!supplier || p.supplier === supplier) && (!category || p.category === category) && words.every((w) => p.text.includes(w)));
  const filtered = !!(q || supplier || category);
  const card = (p: GalleryItem, i: number) => (
            <li key={p.id} className="sc">
              <div className="sc__img" style={{ background: p.cover?.tint ?? undefined }}>
                {p.cover ? <img src={`/media/products/${p.cover.id}-sm.webp`} alt="" width={p.cover.width} height={p.cover.height} loading={i < 8 ? "eager" : "lazy"} decoding="async" /> : <Icon id="camera" size={30} />}
                <span className="gx-tag" data-tone={p.stock <= 0 ? "bad" : p.stock <= LOW ? "warn" : "ok"}>{p.stock <= 0 ? "Out of stock" : p.stock <= LOW ? `Only ${p.stock} left` : `${p.stock} in stock`}</span>
              </div>
              <div className="sc__body">
                <p className="sc__meta">{p.supplier}</p>
                <h2 className="sc__name"><Link href={`/admin/products/${p.id}`}>{p.name}</Link></h2>
                {(p.when || p.options > 1) && <p className="sc__when">{[p.when, p.options > 1 ? `${p.options} options, cheapest price shown` : null].filter(Boolean).join(" · ")}</p>}
                <dl className="sc__nums">
                  <div><dt>Supplier</dt><dd>{price(p.cost)}</dd></div>
                  <div><dt>Company</dt><dd>{price(p.company)}</dd></div>
                  <div className="sc__earn"><dt>Retail price</dt><dd>{price(p.retail)}</dd></div>
                </dl>
              </div>
            </li>
  );

  return (
    <>
      {suppliers.length > 1 && <SupplierStrip total={items.length} value={supplier} onChange={setSupplier}
        suppliers={suppliers.map((n) => ({ key: n, name: n, count: items.filter((p) => p.supplier === n).length })).sort((a, b) => b.count - a.count)} />}
      <div className="gx-filters" role="search" aria-label="Filter products">
        <label className="gx-search"><Icon id="search" size={18} /><span className="sr-only">Search products</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, supplier, SKU" /></label>
        {categories.length > 1 && <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}><option value="">All categories</option>{categories.map((c) => <option key={c}>{c}</option>)}</select>}
      </div>
      <p className="gx-count" role="status">{filtered ? `${shown.length} of ${items.length}` : items.length} product{items.length === 1 ? "" : "s"}
        {filtered && <button type="button" onClick={() => { setQ(""); setSupplier(""); setCategory(""); }}>Clear filters</button>}</p>
      {shown.length === 0 ? <div className="p-empty">No products match these filters.</div> : supplier ? (
        <ul className="pg-grid">{shown.map(card)}</ul>
      ) : groupBy(shown, (p) => p.supplier, (p) => p.supplier).map((g) => (
        <section key={g.key} className="ss2-sec">
          <GroupHead name={g.name} count={g.items.length} onOnly={() => { setSupplier(g.key); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
          <ul className="pg-grid">{g.items.map(card)}</ul>
        </section>
      ))}
    </>
  );
}
