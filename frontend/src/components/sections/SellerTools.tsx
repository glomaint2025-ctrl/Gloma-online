"use client";

import { useState } from "react";
import { site } from "@/config/site";
import { ArrowRight } from "@/components/ui/Icons";

const rs = (n: number) => `Rs ${Math.round(n).toLocaleString("en-US")}`;
const fill = (v: number, min: number, max: number) => ({ "--f": `${((v - min) / (max - min)) * 100}%` }) as React.CSSProperties;

/** Example profit calculator: one big number that follows the two sliders. */
export default function SellerTools() {
  const { title, note, example, cta } = site.sellerTools;
  const [price, setPrice] = useState(example.selling);
  const [orders, setOrders] = useState(30);
  const each = price - example.company, max = example.company * 2;
  const total = rs(each * orders);
  return (
    <section id="sellers" className="ld ld-profit" aria-labelledby="tools-title">
      <h2 id="tools-title" className="h2" data-reveal>{title}</h2>
      {/* the size follows the number of characters, so it always fills one line */}
      <p className="ld-profit__n" style={{ "--l": total.length } as React.CSSProperties}>{total}</p>
      <p className="ld-profit__say">You keep <b>{rs(each)}</b> on each sale. That is {orders} {orders === 1 ? "order" : "orders"} in a month.</p>
      <div className="ld-sliders">
        <label>You sell for <output>{rs(price)}</output>
          <input type="range" min={example.company} max={max} step={50} value={price} aria-valuetext={rs(price)} onChange={(e) => setPrice(Number(e.target.value))} style={fill(price, example.company, max)} />
        </label>
        <label>Orders in a month <output>{orders}</output>
          <input type="range" min={1} max={100} value={orders} onChange={(e) => setOrders(Number(e.target.value))} style={fill(orders, 1, 100)} />
        </label>
      </div>
      <a href={cta.href} className="btn btn--pill st__btn st__btn--dark">{cta.label} <ArrowRight size={18} /></a>
      <p className="ld-profit__note">Example product with a Company price of {rs(example.company)}. {note}</p>
    </section>
  );
}
