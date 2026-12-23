"use client";

import { useState } from "react";
import type { StoreItem } from "@/store/item";
import ProductCard from "./ProductCard";

/** Everything a shop sells: featured products first, or one category when the customer picks it. A small shop gets bigger cards, so three products fill the row as well as twelve do. */
export default function ShopProducts({ featured, rest }: { featured: StoreItem[]; rest: StoreItem[] }) {
  const [cat, setCat] = useState("");
  const all = [...featured, ...rest];
  const cats = [...new Set(all.map((p) => p.categoryLabel))].sort();
  const picked = cats.includes(cat);
  const items = picked ? all.filter((p) => p.categoryLabel === cat) : all;
  const top = new Set(featured.map((p) => p.id));
  const n = all.length === 5 || all.length === 6 ? 3 : Math.min(all.length, 4); // products in a row
  return (
    <section className="sfa" aria-labelledby="sf-all">
      <h2 id="sf-all" className="sr-only">{picked ? cat : "All products"}</h2>
      {cats.length > 1 && (
        <div className="sfa-cats" role="group" aria-label="Categories">
          {["", ...cats].map((c) => <button key={c} type="button" aria-pressed={picked ? c === cat : !c} onClick={() => setCat(c)}>{c || "All"}</button>)}
        </div>
      )}
      <div className="sf-list" key={cat}>
        <div className="sfa-grid" data-n={n} data-few={all.length < 4 || undefined}>
          {items.map((p, i) => <ProductCard key={p.id} p={p} priority={i < 4} tile featured={top.has(p.id)} />)}
        </div>
      </div>
    </section>
  );
}
