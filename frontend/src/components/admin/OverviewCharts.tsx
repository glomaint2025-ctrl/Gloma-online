"use client";

import { useEffect, useRef, useState } from "react";
import type { Bar } from "@/server/admin/overview";
import { lkr } from "./money";

type Unit = "lkr" | "orders";
const show = (v: number, unit: Unit) => (unit === "lkr" ? lkr(v) : `${v.toLocaleString("en-LK")} order${v === 1 ? "" : "s"}`);

/** A round step (1, 2 or 5 × 10ⁿ) that puts about four gridlines under the highest bar. */
function scale(max: number, least: number) {
  const raw = Math.max(max / 4, least), p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * p).find((s) => s >= raw - 1e-9)!;
  const n = Math.max(1, Math.ceil(max / step));
  return Array.from({ length: n + 1 }, (_, i) => i * step);
}
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

/** Columns over time for one measure: hover or arrow keys for a value, and the same numbers as a table. */
export function TimeColumns({ data, unit, title, when }: { data: Bar[]; unit: Unit; title: string; when: string }) {
  const ref = useRef<HTMLElement>(null);
  const [W, setW] = useState(520);
  const [hi, setHi] = useState<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = 210, L = 44, R = 6, T = 12, B = 26;
  const per = unit === "lkr" ? 100 : 1; // the axis is in rupees, the data in cents
  const ticks = scale(Math.max(...data.map((d) => d.v)) / per, 1);
  const top = ticks[ticks.length - 1] * per;
  const band = (W - L - R) / data.length, bw = Math.min(24, Math.max(2, band - Math.max(2, band * 0.3)));
  const x = (i: number) => L + band * (i + 0.5), y = (v: number) => T + (H - T - B) * (1 - v / top);
  const every = Math.ceil(52 / band);
  const path = (i: number, v: number) => {
    const a = x(i) - bw / 2, y0 = y(v), y1 = y(0), r = Math.min(4, bw / 2, y1 - y0);
    return `M${a},${y1}V${y0 + r}Q${a},${y0} ${a + r},${y0}H${a + bw - r}Q${a + bw},${y0} ${a + bw},${y0 + r}V${y1}Z`;
  };
  const move = (e: React.KeyboardEvent) => {
    const last = data.length - 1, at = hi ?? last;
    const to = { ArrowLeft: Math.max(0, at - 1), ArrowRight: Math.min(last, at + 1), Home: 0, End: last }[e.key];
    if (to !== undefined) { e.preventDefault(); setHi(to); }
  };
  return (
    <figure className="d-chart ov-chart" ref={ref}>
      <div className="ov-plot">
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" tabIndex={0} aria-label={`${title}. Use the left and right arrow keys to read each ${when.toLowerCase()}.`}
          onKeyDown={move} onFocus={() => setHi((h) => h ?? data.length - 1)} onBlur={() => setHi(null)} onMouseLeave={() => setHi(null)}>
          <g className="grid">{ticks.map((t) => <line key={t} x1={L} x2={W - R} y1={y(t * per)} y2={y(t * per)} />)}</g>
          <g className="axis">
            {ticks.map((t) => <text key={t} x={L - 8} y={y(t * per) + 4} textAnchor="end">{compact.format(t)}</text>)}
            {data.map((d, i) => ((data.length - 1 - i) % every === 0 ? <text key={i} x={Math.min(x(i), W - 20)} y={H - 6} textAnchor="middle">{d.label}</text> : null))}
          </g>
          {data.map((d, i) => (
            <g key={i}>
              {d.v > 0 && <path className={`bar${hi === i ? " is-on" : ""}`} d={path(i, d.v)} style={{ ["--i" as string]: i }} />}
              <rect className="hit" x={L + band * i} y={T} width={band} height={H - T - B} onMouseEnter={() => setHi(i)} onClick={() => setHi(i)} />
            </g>
          ))}
        </svg>
        {hi !== null && data[hi] && (
          <div className="d-tip" role="status" style={{ left: Math.min(Math.max(x(hi), 90), W - 90), top: Math.max(y(data[hi].v), 44) }}>{data[hi].title} · <b>{show(data[hi].v, unit)}</b></div>
        )}
      </div>
      <details>
        <summary>Show as table</summary>
        <div className="ov-table"><table className="d-table">
          <thead><tr><th>{when}</th><th className="num">{unit === "lkr" ? "Sales" : "Orders"}</th></tr></thead>
          <tbody>{data.map((d, i) => <tr key={i}><td>{d.title}</td><td className="num">{unit === "lkr" ? lkr(d.v) : d.v}</td></tr>)}</tbody>
        </table></div>
      </details>
    </figure>
  );
}

/** Slice colours in a fixed order, checked for colour-blind readers; the last slice (everything else) is grey. */
const SLICES = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac"], REST = "#8b93a1";

/** Shares of one whole, up to six parts. The list beside it is the legend and gives every number. */
export function Pie({ rows, what }: { rows: { label: string; v: number }[]; what: string }) {
  const [hi, setHi] = useState<number | null>(null);
  const total = rows.reduce((n, r) => n + r.v, 0);
  const share = (v: number) => { const p = (v / total) * 100; return v > 0 && p < 1 ? "<1%" : `${Math.round(p)}%`; };
  const R = 94, at = (turn: number, r: number) => [100 + r * Math.sin(turn * 2 * Math.PI), 100 - r * Math.cos(turn * 2 * Math.PI)].map((n) => n.toFixed(2)).join(",");
  let from = 0;
  const parts = rows.map((r, i) => {
    const start = from, part = r.v / total;
    from += part;
    return { ...r, start, part, color: SLICES[i] ?? REST };
  });
  const dim = (i: number) => (hi !== null && hi !== i ? "is-dim" : undefined);
  return (
    <div className="ov-pie" onMouseLeave={() => setHi(null)}>
      <svg viewBox="0 0 200 200" role="img" aria-label={`Pie chart of ${total} ${what}. ${rows.map((r) => `${r.label}: ${r.v}`).join(", ")}.`}>
        {parts.map((p, i) => p.v === 0 ? null : p.part === 1
          ? <circle key={i} cx={100} cy={100} r={R} fill={p.color} onMouseEnter={() => setHi(i)} style={{ ["--i" as string]: i }} />
          : <path key={i} className={dim(i)} fill={p.color} onMouseEnter={() => setHi(i)} style={{ ["--i" as string]: i }} d={`M100,100L${at(p.start, R)}A${R},${R} 0 ${p.part > 0.5 ? 1 : 0} 1 ${at(p.start + p.part, R)}Z`} />)}
        {parts.map((p, i) => {
          if (p.part < 0.08) return null; // no room inside; the list has it
          const [x, y] = p.part === 1 ? ["100", "100"] : at(p.start + p.part / 2, R * 0.66).split(",");
          return <text key={i} x={x} y={y} fill="#081830" style={{ ["--i" as string]: i }}>{share(p.v)}</text>;
        })}
      </svg>
      <ul>
        {parts.map((p, i) => (
          <li key={i} className={hi === i ? "is-on" : undefined} onMouseEnter={() => setHi(i)} style={{ ["--i" as string]: i }}>
            <i style={{ background: p.color }} aria-hidden="true" /><span>{p.label}</span><b>{p.v}</b><small>{share(p.v)}</small>
          </li>
        ))}
      </ul>
    </div>
  );
}
