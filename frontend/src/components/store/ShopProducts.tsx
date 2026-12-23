"use client";

import { useState, type ReactNode } from "react";
import type { StoreItem } from "@/store/item";
import ProductCard from "./ProductCard";

/** Everything a shop sells: featured products first, with the shop's banner after the first two, or one category when the customer picks it. `action` sits beside the categories. */
export default function ShopProducts({ featured, rest, banner, action }: { featured: StoreItem[]; rest: StoreItem[]; banner: ReactNode; action: ReactNode }) {
  const [cat, setCat] = useState("");
  const all = [...featured, ...rest];
  const cats = [...new Set(all.map((p) => p.categoryLabel))].sort();
  const picked = cats.includes(cat);
  const items = picked ? all.filter((p) => p.categoryLabel === cat) : all;
  const top = new Set(featured.map((p) => p.id));
  const card = (p: StoreItem, i: number) => <ProductCard key={p.id} p={p} priority={i < 4} tile featured={top.has(p.id)} />;
  return (
    <section aria-labelledby="sf-all">
      <header className="sfa-head">
        <h2 id="sf-all" className="sr-only">{picked ? cat : "All products"}</h2>
        {cats.length > 1 && (
          <div className="sfa-cats" role="group" aria-label="Categories">
            {["", ...cats].map((c) => <button key={c} type="button" aria-pressed={picked ? c === cat : !c} onClick={() => setCat(c)}>{c || "All"}</button>)}
          </div>
        )}
        {action}
      </header>
      <div className="sf-list" key={cat}>
        <div className="s-grid s-grid--4 sfa-grid">
          {items.slice(0, 2).map(card)}
          {!picked && banner}
          {items.slice(2).map((p, i) => card(p, i + 2))}
        </div>
      </div>
    </section>
  );
}
