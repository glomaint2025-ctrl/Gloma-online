"use client";

import { useId, useState } from "react";

const rs = (n: number) => "Rs " + Math.round(n).toLocaleString("en-LK");

/** Example only: move the price and orders to see what a reseller keeps. The company price is a made-up example. */
export default function ProfitCalc({ product, cost, min, max }: { product: string; cost: number; min: number; max: number }) {
  const id = useId();
  const [price, setPrice] = useState(Math.round((cost * 1.2) / 50) * 50);
  const [orders, setOrders] = useState(30);
  const each = Math.max(0, price - cost);
  const pct = ((price - min) / (max - min)) * 100;
  const opct = ((orders - 1) / 199) * 100;
  return (
    <figure className="pc" aria-label="Example profit calculator">
      <span className="tcard__tag">Example</span>
      <div className="pc__head">
        <span className="pc__thumb" aria-hidden="true">📦</span>
        <div><b>{product}</b><small>Company price {rs(cost)}</small></div>
      </div>

      <label className="pc__row" htmlFor={`${id}-p`}><span>Your selling price</span><b>{rs(price)}</b></label>
      <input id={`${id}-p`} className="pc__range" type="range" min={min} max={max} step={50} value={price} onChange={(e) => setPrice(Number(e.target.value))} style={{ ["--p" as string]: `${pct}%` }} />

      <label className="pc__row" htmlFor={`${id}-o`}><span>Orders a month</span><b>{orders}</b></label>
      <input id={`${id}-o`} className="pc__range" type="range" min={1} max={200} value={orders} onChange={(e) => setOrders(Number(e.target.value))} style={{ ["--p" as string]: `${opct}%` }} />

      <div className="pc__out" aria-live="polite">
        <div><small>You keep per sale</small><strong key={each} className="pc__pop">{rs(each)}</strong></div>
        <div className="pc__month"><small>In a month</small><strong key={each * orders} className="pc__pop">{rs(each * orders)}</strong></div>
      </div>
      <figcaption>Before courier and other costs. Your real prices show on each product.</figcaption>
    </figure>
  );
}
