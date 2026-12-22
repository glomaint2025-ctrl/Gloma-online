import Link from "next/link";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { fulfilmentGroups, orderItems, orders, products, supplierDocuments, warehouses } from "@/server/db/schema";
import { supplierContext } from "@/server/auth/current";
import { IN_PROGRESS, SOLD, supplierDashboard } from "@/server/supplier/dashboard";
import { Icon } from "@/components/ui/Icons";
import CountUp from "@/components/seller/CountUp";
import DayBars, { lastDays } from "@/components/seller/DayBars";

export const metadata = { title: "Overview" };

const fmt = (cents: number) => `Rs ${Math.round(cents / 100).toLocaleString("en-LK")}`;
const list = (xs: readonly string[]) => sql.join(xs.map((x) => sql`${x}`), sql`, `);
const ORG: Record<string, [string, string]> = {
  draft: ["Not sent yet", "wait"], under_review: ["Being reviewed", "wait"], approved: ["Approved", "ok"], rejected: ["Changes needed", "bad"], suspended: ["Suspended", "bad"],
};
const PRODUCT: Record<string, [string, string, string]> = {
  approved: ["Live", "ok", "#168a4b"], pending_review: ["In review", "wait", "#d9a243"], draft: ["Draft", "go", "#1f5bd8"], rejected: ["Needs changes", "bad", "#c0392b"], archived: ["Archived", "go", "#8a94a6"],
};
const ago = (d: Date) => {
  const h = Math.round((Date.now() - d.getTime()) / 36e5);
  if (h < 1) return "just now"; if (h < 24) return `${h} h ago`;
  const days = Math.round(h / 24); return days === 1 ? "yesterday" : days < 7 ? `${days} days ago` : d.toLocaleDateString("en-LK", { day: "numeric", month: "short" });
};

export default async function SupplierHome() {
  const { org, db } = await supplierContext();
  const mine = and(eq(fulfilmentGroups.organizationId, org.id));
  const [dash, recent, [docs], [whs], daily, stages] = await Promise.all([
    supplierDashboard(db, org.id),
    db.select({
      id: products.id, name: products.name, status: products.status, createdAt: products.createdAt,
      imageId: sql<string | null>`(select pi.id from product_images pi where pi.product_id = ${products.id} order by pi.sort_order limit 1)`,
    }).from(products).where(eq(products.organizationId, org.id)).orderBy(desc(products.createdAt)).limit(6),
    db.select({ n: sql<number>`count(*)::int` }).from(supplierDocuments).where(and(eq(supplierDocuments.organizationId, org.id), eq(supplierDocuments.kind, "business_registration"))),
    db.select({ n: sql<number>`count(*)::int` }).from(warehouses).where(eq(warehouses.organizationId, org.id)),
    // Orders for this supplier's products, by day: the supplier's own price × quantity (cancelled and returned left out).
    db.select({
      day: sql<string>`to_char(${orders.placedAt} at time zone 'Asia/Colombo', 'YYYY-MM-DD')`,
      n: sql<number>`count(distinct ${orders.id})::int`,
      cents: sql<number>`coalesce(sum(${orderItems.qty} * ${orderItems.unitCostCents}), 0)::bigint`,
    }).from(orderItems).innerJoin(fulfilmentGroups, eq(fulfilmentGroups.id, orderItems.groupId)).innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(and(mine, gte(orders.placedAt, new Date(Date.now() - 14 * 864e5)), sql`${orders.status} in (${list([...SOLD, ...IN_PROGRESS])})`))
      .groupBy(sql`1`),
    db.select({
      toPack: sql<number>`count(*) filter (where ${fulfilmentGroups.status} in ('pending', 'stock_reserved', 'processing', 'packed', 'ready_for_dispatch') and ${orders.status} not in ('cancelled', 'pending_confirmation', 'draft'))::int`,
      onWay: sql<number>`count(*) filter (where ${orders.status} in ('dispatched', 'in_transit', 'out_for_delivery'))::int`,
      delivered: sql<number>`count(*) filter (where ${orders.status} in (${list(SOLD)}))::int`,
      returned: sql<number>`count(*) filter (where ${orders.status} in ('delivery_failed', 'return_requested', 'returning', 'returned', 'refunded'))::int`,
    }).from(fulfilmentGroups).innerJoin(orders, eq(orders.id, fulfilmentGroups.orderId)).where(mine),
  ]);
  const c = dash.counts, t = dash.totals;
  const added = (c.draft ?? 0) + (c.pending_review ?? 0) + (c.approved ?? 0) + (c.rejected ?? 0);
  const submitted = ["under_review", "approved", "suspended"].includes(org.status);
  const steps = [
    { done: docs.n > 0, label: "Upload your business registration", href: "/supplier/verification", cta: "Upload" },
    { done: submitted, label: "Send your application for review", href: "/supplier/verification", cta: "Send" },
    { done: org.status === "approved", label: "Gloma Online approves your account", href: "/supplier/verification", cta: "See status" },
    { done: whs.n > 0, label: "Add a warehouse (where you keep stock)", href: "/supplier/inventory", cta: "Add warehouse" },
    { done: added > 0, label: "Add your first product", href: "/supplier/products/new", cta: "Add product" },
    { done: (c.approved ?? 0) > 0, label: "Get a product approved", href: "/supplier/products", cta: "My products" },
  ];
  const left = steps.filter((s) => !s.done).length;
  const days = lastDays(daily);
  const twoWeeks = days.reduce((a, d) => a + d.cents, 0), twoWeeksOrders = days.reduce((a, d) => a + d.n, 0);
  const st = stages[0] ?? { toPack: 0, onWay: 0, delivered: 0, returned: 0 };
  const [orgLabel, orgTone] = ORG[org.status] ?? [org.status, "wait"];

  // Products by status, as a ring.
  const slices = (["approved", "pending_review", "draft", "rejected"] as const).map((k) => ({ k, n: c[k] ?? 0 })).filter((x) => x.n > 0);
  const ringTotal = slices.reduce((a, x) => a + x.n, 0);
  let at = 0;
  const ring = slices.map((x) => { const from = at; at += x.n / ringTotal; return `${PRODUCT[x.k][2]} ${from * 360}deg ${at * 360}deg`; }).join(", ");
  const best = dash.rows.slice(0, 6);
  const bestTop = Math.max(1, ...best.map((r) => r.soldCents + r.goingCents));

  return (
    <div className="rv">
      <section className="rv-hero" aria-labelledby="sp-h">
        <div className="rv-hero__top">
          <div>
            <p className="rv-hi">Supplier portal</p>
            <h1 id="sp-h">{org.name}</h1>
            <span className="rv-pill rv-pill--hero" data-tone={orgTone}><Icon id={orgTone === "ok" ? "shield" : "clock"} size={14} /> {orgLabel}</span>
          </div>
          <div className="rv-acts">
            <Link href="/supplier/products/new" className="rv-btn rv-btn--gold"><Icon id="plus" size={17} /> Add product</Link>
            <Link href="/supplier/inventory" className="rv-btn"><Icon id="grid" size={17} /> Stock</Link>
            <Link href="/supplier/orders" className="rv-btn"><Icon id="truck" size={17} /> Orders</Link>
          </div>
        </div>
        <dl className="rv-money">
          <div className="rv-money__main"><dt>Your earnings</dt><dd><CountUp value={t.soldCents / 100} money /></dd><p>For {t.soldUnits} unit{t.soldUnits === 1 ? "" : "s"} delivered to customers</p></div>
          <div><dt>On the way</dt><dd><CountUp value={t.goingCents / 100} money /></dd><p>{t.goingUnits} unit{t.goingUnits === 1 ? "" : "s"} not delivered yet</p></div>
          <div><dt>Products live</dt><dd><CountUp value={c.approved ?? 0} /></dd><p>of {added} you added</p></div>
          <div><dt>Units sold</dt><dd><CountUp value={t.soldUnits} /></dd><p>Delivered to customers</p></div>
        </dl>
      </section>

      {org.status === "rejected" && org.statusReason && (
        <div className="rv-alert" data-tone="bad"><Icon id="undo" size={18} /><span><b>Changes needed:</b> {org.statusReason}</span><Link href="/supplier/verification" className="rv-btn rv-btn--ink">Update and resend</Link></div>
      )}
      {org.status === "suspended" && <div className="rv-alert" data-tone="bad"><Icon id="shield" size={18} /><span><b>Account suspended.</b> {org.statusReason}</span></div>}

      {left > 0 && (
        <section className="rv-card rv-start" aria-labelledby="sp-start">
          <header>
            <div><p className="rv-k">Get started</p><h2 id="sp-start">{left} step{left === 1 ? "" : "s"} to start selling</h2></div>
            <div className="rv-ring" style={{ ["--p" as string]: (steps.length - left) / steps.length }} aria-label={`${steps.length - left} of ${steps.length} done`}><span>{steps.length - left}/{steps.length}</span></div>
          </header>
          <ol>
            {steps.map((s, k) => (
              <li key={s.label} data-done={s.done}>
                <span className="rv-start__n">{s.done ? <Icon id="check" size={16} /> : k + 1}</span>
                <div><b>{s.label}</b></div>
                {!s.done && <Link href={s.href} className="rv-btn rv-btn--ink">{s.cta} <Icon id="arrowLeft" size={15} /></Link>}
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="rv-pipe" aria-label="Orders by stage">
        {([
          { icon: "box", label: "To pack", n: st.toPack, tone: "wait" },
          { icon: "truck", label: "On the way", n: st.onWay, tone: "go" },
          { icon: "check", label: "Delivered", n: st.delivered, tone: "ok" },
          { icon: "undo", label: "Returns & failed", n: st.returned, tone: "bad" },
        ] as const).map((p) => (
          <Link key={p.label} href="/supplier/orders" data-tone={p.tone} data-zero={p.n === 0}>
            <span className="rv-pipe__icon"><Icon id={p.icon} size={20} /></span>
            <span className="rv-pipe__n"><CountUp value={p.n} /></span>
            <span className="rv-pipe__l">{p.label}</span>
          </Link>
        ))}
      </section>

      <div className="rv-grid rv-grid--wide">
        <section className="rv-card" aria-labelledby="sp-chart">
          <header>
            <div><p className="rv-k">Last 14 days</p><h2 id="sp-chart">Orders for your products</h2></div>
            <p className="rv-chart__sum"><b>{fmt(twoWeeks)}</b><small>{twoWeeksOrders} order{twoWeeksOrders === 1 ? "" : "s"} · at your price</small></p>
          </header>
          <DayBars days={days} empty="Orders for your products will show here." />
        </section>

        <section className="rv-card" aria-labelledby="sp-ring">
          <header><div><p className="rv-k">Your catalogue</p><h2 id="sp-ring">Products</h2></div></header>
          {ringTotal === 0 ? (
            <div className="rv-empty"><span><Icon id="box" size={24} /></span><p>No products yet.</p><Link href="/supplier/products/new" className="rv-btn rv-btn--ink">Add product</Link></div>
          ) : (
            <div className="rv-donut">
              <div className="rv-donut__ring" style={{ background: `conic-gradient(${ring})` }} role="img" aria-label={slices.map((x) => `${x.n} ${PRODUCT[x.k][0].toLowerCase()}`).join(", ")}>
                <span><b><CountUp value={ringTotal} /></b><small>products</small></span>
              </div>
              <ul>
                {slices.map((x) => (
                  <li key={x.k}><i style={{ background: PRODUCT[x.k][2] }} /><Link href={`/supplier/products?status=${x.k}`}>{PRODUCT[x.k][0]}</Link><b>{x.n}</b></li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      <div className="rv-grid">
        <section className="rv-card" aria-labelledby="sp-best">
          <header><div><p className="rv-k">Sales report</p><h2 id="sp-best">Your best products</h2></div></header>
          {best.length === 0 ? (
            <div className="rv-empty"><span><Icon id="tag" size={24} /></span><p>No orders yet. When a customer orders one of your live products, it shows here.</p></div>
          ) : (
            <>
              <ol className="rv-best">
                {best.map((r, k) => (
                  <li key={r.productId} style={{ ["--w" as string]: (r.soldCents + r.goingCents) / bestTop, ["--i" as string]: k }}>
                    <span className="rv-best__ph"><Icon id="box" size={18} /></span>
                    <div><Link href={`/supplier/products/${r.productId}`}><b>{r.name}</b></Link><i aria-hidden="true" /><small>{r.soldUnits} sold{r.goingUnits ? ` · ${r.goingUnits} on the way` : ""}</small></div>
                    <em>{fmt(r.soldCents + r.goingCents)}</em>
                  </li>
                ))}
              </ol>
              <p className="rv-foot">Amounts are your price × units, for delivered orders and ones on the way. Gloma Online pays you after delivery.</p>
            </>
          )}
        </section>

        <section className="rv-card rv-recent" aria-labelledby="sp-recent">
          <header><div><p className="rv-k">Recently added</p><h2 id="sp-recent">Your products</h2></div><Link href="/supplier/products" className="rv-more">All products →</Link></header>
          {recent.length === 0 ? (
            <div className="rv-empty"><span><Icon id="box" size={24} /></span><p>Add a product and Gloma Online will review it.</p><Link href="/supplier/products/new" className="rv-btn rv-btn--ink">Add product</Link></div>
          ) : (
            <ul className="rv-orders">
              {recent.map((p, k) => {
                const [label, tone] = PRODUCT[p.status] ?? [p.status, "wait"];
                return (
                  <li key={p.id} style={{ ["--i" as string]: k }}>
                    <Link href={`/supplier/products/${p.id}`}>
                      {p.imageId ? <img className="rv-orders__img" src={`/media/products/${p.imageId}-sm.webp`} alt="" width={40} height={40} loading="lazy" /> : <span className="rv-orders__av"><Icon id="box" size={18} /></span>}
                      <span className="rv-orders__who"><b>{p.name}</b><small>Added {ago(new Date(p.createdAt))}</small></span>
                      <span className="rv-pill" data-tone={tone}>{label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
