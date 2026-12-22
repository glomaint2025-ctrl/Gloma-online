"use client";

import { useState } from "react";
import type { StoreItem } from "@/store/item";
import ProductCard from "./ProductCard";

const Grid = ({ items, priority }: { items: StoreItem[]; priority?: boolean }) => <div className="s-grid s-grid--4">{items.map((p, i) => <ProductCard key={p.id} p={p} priority={priority && i < 4} />)}</div>;

/** Everything a shop sells: its featured products first, or one category when the customer picks it. */
export default function ShopProducts({ featured, rest }: { featured: StoreItem[]; rest: StoreItem[] }) {
  const [cat, setCat] = useState("");
  const all = [...featured, ...rest];
  const cats = [...new Set(all.map((p) => p.categoryLabel))].sort();
  const shown = all.filter((p) => p.categoryLabel === cat);
  const picked = shown.length > 0;
  return (
    <>
      {cats.length > 1 && (
        <div className="src-cats sf-cats" role="group" aria-label="Categories">
          {["", ...cats].map((c) => <button key={c} type="button" aria-pressed={picked ? c === cat : !c} onClick={() => setCat(c)}>{c || "All"}<span>{c ? all.filter((p) => p.categoryLabel === c).length : all.length}</span></button>)}
        </div>
      )}
      <div className="sf-list" key={cat}>
      {picked ? (
        <section aria-labelledby="sf-cat"><h2 id="sf-cat" className="sf-h">{cat}</h2><Grid items={shown} /></section>
      ) : (
        <>
          {featured.length > 0 && <section aria-labelledby="sf-feat"><h2 id="sf-feat" className="sf-h">Featured</h2><Grid items={featured} priority /></section>}
          {rest.length > 0 && <section aria-labelledby="sf-all"><h2 id="sf-all" className="sf-h">{featured.length ? "More products" : "All products"}</h2><Grid items={rest} priority={!featured.length} /></section>}
        </>
      )}
      </div>
    </>
  );
}
