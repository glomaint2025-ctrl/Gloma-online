import { Icon } from "@/components/ui/Icons";

export type Day = { key: string; label: string; short: string; n: number; cents: number };
const fmt = (cents: number) => `Rs ${Math.round(cents / 100).toLocaleString("en-LK")}`;

/** The last `count` days in Sri Lanka time, oldest first, filled in from rows keyed YYYY-MM-DD. */
export function lastDays(rows: { day: string; n: number; cents: number | string }[], count = 14): Day[] {
  const by = new Map(rows.map((r) => [r.day, r]));
  return Array.from({ length: count }, (_, k) => {
    const d = new Date(Date.now() - (count - 1 - k) * 864e5);
    const key = d.toLocaleDateString("en-CA", { timeZone: "Asia/Colombo" });
    const r = by.get(key);
    return { key, label: d.toLocaleDateString("en-LK", { day: "numeric", month: "short", timeZone: "Asia/Colombo" }), short: d.toLocaleDateString("en-LK", { weekday: "narrow", timeZone: "Asia/Colombo" }), n: r?.n ?? 0, cents: Number(r?.cents ?? 0) };
  });
}

/** One bar per day that grows in, with the amount and order count on hover or focus. */
export default function DayBars({ days, empty }: { days: Day[]; empty: string }) {
  const top = Math.max(1, ...days.map((d) => d.cents));
  const none = days.every((d) => d.cents === 0);
  const orders = (n: number) => `${n} order${n === 1 ? "" : "s"}`;
  return (
    <div className="rv-bars" data-empty={none} style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
      {days.map((d, k) => (
        <div key={d.key} className="rv-bar" data-zero={d.cents === 0} style={{ ["--h" as string]: d.cents / top, ["--i" as string]: k }} tabIndex={0} aria-label={`${d.label}: ${fmt(d.cents)}, ${orders(d.n)}`}>
          <i />
          <span className="rv-bar__tip"><b>{fmt(d.cents)}</b>{d.label} · {orders(d.n)}</span>
          <small aria-hidden="true">{k % 2 === 1 || k === days.length - 1 ? d.short : ""}</small>
        </div>
      ))}
      {none && <p className="rv-bars__empty"><Icon id="sparkle" size={18} /> {empty}</p>}
    </div>
  );
}
