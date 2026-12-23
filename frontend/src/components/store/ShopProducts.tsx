"use client";

import { useState } from "react";
import type { StoreItem } from "@/store/item";
import ProductCard from "./ProductCard";

/** Everything a shop sells: featured products first and the first one large, or one category when the customer picks it. */
export default function ShopProducts({ featured, rest }: { featured: StoreItem[]; rest: StoreItem[] }) {
  const [cat, setCat] = useState("");
  const all = [...featured, ...rest];
  const cats = [...new Set(all.map((p) => p.categoryLabel))].sort();
  const picked = cats.includes(cat);
  const items = picked ? all.filter((p) => p.categoryLabel === cat) : all;
  const top = new Set(featured.map((p) => p.id));
  return (
    <section aria-labelledby="sf-all">
      <header className="sfa-head">
        <h2 id="sf-all">{picked ? cat : "Everything in the shop"}</h2>
        {cats.length > 1 && (
          <div className="sfa-cats" role="group" aria-label="Categories">
            {["", ...cats].map((c) => <button key={c} type="button" aria-pressed={picked ? c === cat : !c} onClick={() => setCat(c)}>{c || "All"}</button>)}
          </div>
        )}
      </header>
      <div className="sf-list" key={cat}>
        <div className="s-grid s-grid--4 sfa-grid" data-big={(!picked && items.length > 4) || undefined}>
          {items.map((p, i) => <ProductCard key={p.id} p={p} priority={i < 4} tile featured={top.has(p.id)} />)}
        </div>
      </div>
    </section>
  );
}
