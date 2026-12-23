"use client";

import { useState } from "react";
import { SAMPLE, type Day } from "./DayBars";

const fmt = (cents: number) => `Rs ${Math.round(cents / 100).toLocaleString("en-LK")}`;

/** What the reseller earned each day: tap a bar to read that day. With no earnings yet it shows a labelled sample. */
export default function EarnChart({ days, sales = "", orders = 0, title = "What you earned", empty = "Your earnings will grow here as orders come in." }: { days: Day[]; sales?: string; orders?: number; title?: string; empty?: string }) {
  const [at, setAt] = useState(days.length - 1);
  const none = days.every((d) => d.cents === 0);
  const shown = none ? days.map((d, k) => ({ ...d, cents: SAMPLE[k % SAMPLE.length] * 100 })) : days;
  const top = Math.max(1, ...shown.map((d) => d.cents));
  const day = shown[at];
  return (
    <section className="rh-card rh-chart" aria-labelledby="rh-chart">
      <header>
        <div>
          <h2 id="rh-chart">{title}</h2>
          {none ? <p><span className="rh-sample">Sample</span> {empty}</p> : <p>{day.label} · {day.n} order{day.n === 1 ? "" : "s"}</p>}
        </div>
        {!none && <b className="rh-num" aria-live="polite">{fmt(day.cents)}</b>}
      </header>
      <div className="rh-bars" data-sample={none || undefined}>
        {shown.map((d, k) => (
          <button key={d.key} type="button" disabled={none} aria-pressed={!none && k === at} aria-label={`${d.label}: ${fmt(d.cents)}`} onClick={() => setAt(k)}
            style={{ ["--h" as string]: d.cents / top, ["--i" as string]: k }}><i />{Number(d.key.slice(-2))}</button>
        ))}
      </div>
      {orders > 0 && <p className="rh-chart__foot">Total sales <b>{sales}</b> from {orders} order{orders === 1 ? "" : "s"} so far</p>}
    </section>
  );
}
