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

/** Made-up earnings for an empty chart, so a new reseller sees what it will look like. Same every load. */
export const SAMPLE = [1200, 0, 2400, 1800, 3100, 900, 2600, 4200, 3300, 0, 5100, 3800, 6200, 4700];
export const SAMPLE_N = [1, 0, 2, 1, 2, 1, 2, 3, 2, 0, 3, 2, 4, 3];

/** One bar per day that grows in, with the amount and order count on hover or focus. With no earnings yet it shows a labelled, animated sample. */
export default function DayBars({ days, empty }: { days: Day[]; empty: string }) {
  const none = days.every((d) => d.cents === 0);
  const shown = none ? days.map((d, k) => ({ ...d, cents: SAMPLE[k % SAMPLE.length] * 100, n: SAMPLE_N[k % SAMPLE_N.length] })) : days;
  const top = Math.max(1, ...shown.map((d) => d.cents));
  const orders = (n: number) => `${n} order${n === 1 ? "" : "s"}`;
  return (<>
    {none && (
      <p className="rv-bars__demo" role="note">
        <span className="rv-bars__tag">Sample</span>
        <span><Icon id="sparkle" size={15} /> {empty}</span>
      </p>
    )}
    <div className="rv-bars" data-demo={none || undefined} style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
      {shown.map((d, k) => (
        <div key={d.key} className="rv-bar" data-zero={d.cents === 0} style={{ ["--h" as string]: d.cents / top, ["--i" as string]: k }} tabIndex={0}
          aria-label={none ? `Sample ${d.label}: ${fmt(d.cents)}` : `${d.label}: ${fmt(d.cents)}, ${orders(d.n)}`}>
          <i />
          <span className="rv-bar__tip"><b>{fmt(d.cents)}</b>{d.label} · {none ? "sample" : orders(d.n)}</span>
          <small aria-hidden="true">{k % 2 === 1 || k === days.length - 1 ? d.short : ""}</small>
        </div>
      ))}
    </div>
  </>);
}
