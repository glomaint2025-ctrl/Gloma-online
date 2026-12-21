/** Figures behind the charts on the admin overview. Days are Sri Lanka days. */
import { and, count, desc, eq, gte, ne, sql } from "drizzle-orm";
import type { Db } from "../db/open";
import { orders, organizations, products } from "../db/schema";

export const RANGES = {
  "7d": { label: "7 days", name: "last 7 days", bars: 7, days: 1 },
  "30d": { label: "30 days", name: "last 30 days", bars: 30, days: 1 },
  "12w": { label: "12 weeks", name: "last 12 weeks", bars: 12, days: 7 },
} as const;
export type Range = keyof typeof RANGES;
export const rangeOf = (v: unknown): Range => (typeof v === "string" && Object.hasOwn(RANGES, v) ? (v as Range) : "30d");

export type Bar = { label: string; title: string; v: number };
type Status = (typeof orders.$inferSelect)["status"];

const DAY = 86_400_000, COLOMBO = 5.5 * 3_600_000; // Sri Lanka has no daylight saving
/** Orders whose goods were never paid for in the end: they count as orders, not as sales. */
const NOT_SALES: readonly Status[] = ["cancelled", "returned", "refunded"];
const STAGES: readonly { label: string; statuses: readonly Status[] }[] = [
  { label: "To confirm", statuses: ["pending_confirmation"] },
  { label: "Preparing", statuses: ["confirmed", "stock_reserved", "processing", "packed", "ready_for_dispatch"] },
  { label: "On the way", statuses: ["dispatched", "in_transit", "out_for_delivery"] },
  { label: "Delivered", statuses: ["delivered", "completed"] },
  { label: "Needs attention", statuses: ["on_hold", "out_of_stock", "delivery_failed"] },
  { label: "Cancelled or returned", statuses: ["cancelled", "return_requested", "returning", "returned", "refunded"] },
];
const DELIVERED = STAGES.findIndex((s) => s.label === "Delivered");
const SAMPLE_SHARES = [0.08, 0.14, 0.18, 0, 0.05, 0.1]; // per stage; Delivered takes what is left
const SUPPLIERS_SHOWN = 5; // a pie stays readable up to six slices, the last being everyone else

const short = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export async function overviewCharts(db: Db, range: Range, now = new Date()) {
  const { bars, days } = RANGES[range];
  const today = Math.floor((now.getTime() + COLOMBO) / DAY); // whole Sri Lanka days since 1970
  const first = today - bars * days + 1;
  const day = sql<number>`floor(extract(epoch from ${orders.placedAt} + interval '330 minutes') / 86400)::int`;
  const [rows, bySupplier, anyOrder] = await Promise.all([
    db.select({ day, status: orders.status, n: count(), cents: sql<string>`sum(${orders.itemsCents})` }).from(orders)
      .where(and(gte(orders.placedAt, new Date(first * DAY - COLOMBO)), ne(orders.status, "draft"))).groupBy(sql`1`, orders.status),
    db.select({ name: organizations.name, n: count() }).from(products).innerJoin(organizations, eq(organizations.id, products.organizationId))
      .where(eq(products.status, "approved")).groupBy(organizations.id, organizations.name).orderBy(desc(count()), organizations.name),
    db.select({ id: orders.id }).from(orders).where(ne(orders.status, "draft")).limit(1),
  ]);

  const empty = (): Bar[] => Array.from({ length: bars }, (_, i) => {
    const from = new Date((first + i * days) * DAY), to = new Date((first + (i + 1) * days - 1) * DAY);
    return { label: short.format(from), title: days === 1 ? short.format(from) : `${short.format(from)} to ${short.format(to)}`, v: 0 };
  });
  const sales = empty(), placed = empty();
  const perStatus = new Map<Status, number>();
  for (const r of rows) {
    const i = Math.floor((r.day - first) / days);
    if (i < 0 || i >= bars) continue;
    placed[i].v += r.n;
    if (!NOT_SALES.includes(r.status)) sales[i].v += Number(r.cents);
    perStatus.set(r.status, (perStatus.get(r.status) ?? 0) + r.n);
  }
  // Before the first order ever, the order charts show made-up figures; the page labels them as sample data.
  const sample = anyOrder.length === 0;
  if (sample) placed.forEach((b, i) => {
    const age = (bars - 1 - i) * days; // later days sell a little more, with a weekly rise and fall
    b.v = Math.round(days * (9 - age / 14 + 2.5 * Math.sin((today - age) * 0.9 * (days === 1 ? 1 : 0.3))));
    sales[i].v = Math.round(b.v * 0.9) * (2_400 + ((i * 37) % 9) * 90) * 100;
  });
  const total = (a: Bar[]) => a.reduce((n, b) => n + b.v, 0);
  const rest = bySupplier.slice(SUPPLIERS_SHOWN);
  const stages = STAGES.map((s) => ({ label: s.label, v: s.statuses.reduce((n, k) => n + (perStatus.get(k) ?? 0), 0) }));
  if (sample) {
    SAMPLE_SHARES.forEach((share, i) => { stages[i].v = Math.round(total(placed) * share); });
    stages[DELIVERED].v = total(placed) - stages.reduce((n, s, i) => (i === DELIVERED ? n : n + s.v), 0);
  }
  return {
    sample, stages, sales, placed, salesCents: total(sales), orders: total(placed),
    suppliers: [
      ...bySupplier.slice(0, SUPPLIERS_SHOWN).map((s) => ({ label: s.name, v: s.n })),
      ...(rest.length ? [{ label: `${rest.length} other supplier${rest.length === 1 ? "" : "s"}`, v: rest.reduce((n, s) => n + s.n, 0) }] : []),
    ],
  };
}
