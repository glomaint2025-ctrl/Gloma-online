import Link from "next/link";
import { count, desc, eq, inArray, ne } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import { disputes, orders, organizations, products, returnCases, shops, users } from "@/server/db/schema";
import { requirePermission } from "@/server/auth/session";
import { adminDashboardFor } from "@/server/admin/access";
import { getAdminFinanceSummary } from "@/server/finance/service";
import { formatLkr } from "@/server/lib/money";
import { overviewCharts, RANGES, rangeOf, type Range } from "@/server/admin/overview";
import { Pie, TimeColumns } from "@/components/admin/OverviewCharts";
import { Icon } from "@/components/ui/Icons";
import CountUp from "@/components/seller/CountUp";
import { STATUS, ago, greet } from "@/components/seller/dashText";

export const metadata = { title: "Overview" };

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ range?: string | string[] }> }) {
  const auth = await requirePermission("admin.access", "/admin");
  const db = await getDb();
  const dashboard = adminDashboardFor(auth.grants);

  if (dashboard === "finance") {
    const summary = await getAdminFinanceSummary(db);
    return (
      <>
        <p className="s-label">Finance</p>
        <h1 style={{ fontSize: "clamp(1.8rem,4vw,2.6rem)", fontWeight: 600, letterSpacing: "-.03em" }}>Finance overview</h1>
        <p style={{ color: "var(--muted)", marginTop: ".4rem" }}>COD settlements and withdrawal requests that need your attention.</p>
        <div className="p-stats">
          <Link className="p-stat" href="/admin/payouts"><span>COD awaiting bank match · {summary.deliveredCount} orders →</span><b>{formatLkr(summary.deliveredCodCents)}</b></Link>
          <Link className="p-stat" href="/admin/payouts"><span>Open withdrawal queue · {summary.openWithdrawalsCount} requests →</span><b>{formatLkr(summary.openWithdrawalsCents)}</b></Link>
          <Link className="p-stat" href="/admin/payouts"><span>Settled orders →</span><b>{summary.reconciledCount}</b></Link>
          <Link className="p-stat" href="/admin/payouts"><span>Platform fee revenue →</span><b>{formatLkr(summary.platformRevenueCents)}</b></Link>
        </div>
      </>
    );
  }

  if (dashboard === "support") {
    const [[approvals], [exceptions], [openReturns], [openDisputes]] = await Promise.all([
      db.select({ n: count() }).from(orders).where(inArray(orders.status, ["pending_confirmation", "out_of_stock"])),
      db.select({ n: count() }).from(orders).where(inArray(orders.status, ["delivery_failed", "returning"])),
      db.select({ n: count() }).from(returnCases).where(inArray(returnCases.status, ["returning", "received_at_warehouse"])),
      db.select({ n: count() }).from(disputes).where(inArray(disputes.status, ["open", "investigating"])),
    ]);
    return (
      <>
        <p className="s-label">Support &amp; operations</p>
        <h1 style={{ fontSize: "clamp(1.8rem,4vw,2.6rem)", fontWeight: 600, letterSpacing: "-.03em" }}>Operations overview</h1>
        <p style={{ color: "var(--muted)", marginTop: ".4rem" }}>Orders, returns, and disputes that need follow-up.</p>
        <div className="p-stats">
          <Link className="p-stat" href="/admin/orders?tab=confirm"><span>Orders awaiting approval →</span><b>{approvals.n}</b></Link>
          <Link className="p-stat" href="/admin/orders?tab=problems"><span>Delivery issues →</span><b>{exceptions.n}</b></Link>
          <Link className="p-stat" href="/admin/returns"><span>Returns awaiting action →</span><b>{openReturns.n}</b></Link>
          <Link className="p-stat" href="/admin/returns"><span>Open disputes →</span><b>{openDisputes.n}</b></Link>
        </div>
      </>
    );
  }

  const range = rangeOf((await searchParams).range), period = RANGES[range];
  const [charts, [u], [s], [pending], [orgs], [orgQueue], [prodQueue], [live], [toConfirm], latest] = await Promise.all([
    overviewCharts(db, range),
    db.select({ n: count() }).from(users),
    db.select({ n: count() }).from(shops),
    db.select({ n: count() }).from(shops).where(eq(shops.status, "pending_approval")),
    db.select({ n: count() }).from(organizations),
    db.select({ n: count() }).from(organizations).where(eq(organizations.status, "under_review")),
    db.select({ n: count() }).from(products).where(eq(products.status, "pending_review")),
    db.select({ n: count() }).from(products).where(eq(products.status, "approved")),
    db.select({ n: count() }).from(orders).where(inArray(orders.status, ["pending_confirmation", "out_of_stock"])),
    db.select({ id: orders.id, reference: orders.reference, customerName: orders.customerName, status: orders.status, totalCents: orders.totalCents, placedAt: orders.placedAt, shop: shops.name })
      .from(orders).leftJoin(shops, eq(shops.id, orders.shopId)).where(ne(orders.status, "draft")).orderBy(desc(orders.placedAt)).limit(6),
  ]);
  const queue = orgQueue.n + prodQueue.n + pending.n + toConfirm.n;
  const people = [
    { label: "Accounts", n: u.n, icon: "user", href: "/admin/users" },
    { label: "Reseller shops", n: s.n, icon: "store", href: "/admin/sellers" },
    { label: "Supplier organisations", n: orgs.n, icon: "truck", href: "/admin/suppliers" },
    { label: "Products on sale", n: live.n, icon: "box", href: "/admin/catalogue" },
  ];
  const peopleTop = Math.max(1, ...people.map((p) => p.n));
  const first = (auth.user.fullName || "").trim().split(/\s+/)[0];
  return (
    <div className="rv">
      <section className="rv-hero" aria-labelledby="ad-h">
        <div className="rv-hero__top">
          <div>
            <p className="rv-hi">{greet()}{first ? `, ${first}` : ""}</p>
            <h1 id="ad-h">Admin overview</h1>
            <span className="rv-pill rv-pill--hero" data-tone={queue ? "wait" : "ok"}><Icon id={queue ? "clock" : "check"} size={14} /> {queue ? `${queue} thing${queue === 1 ? "" : "s"} need${queue === 1 ? "s" : ""} you` : "All caught up"}</span>
          </div>
          <div className="rv-acts">
            <Link href="/admin/products/new" className="rv-btn rv-btn--gold"><Icon id="plus" size={17} /> Add product</Link>
            <Link href="/admin/orders" className="rv-btn"><Icon id="receipt" size={17} /> Orders</Link>
            <Link href="/admin/sellers" className="rv-btn"><Icon id="store" size={17} /> Resellers</Link>
          </div>
        </div>
        <dl className="rv-money">
          <div className="rv-money__main"><dt>Sales, {period.name}</dt><dd><CountUp value={charts.salesCents / 100} money /></dd><p>{charts.sample ? "Sample figures until the first order" : "Without delivery, cancelled or returned orders"}</p></div>
          <div><dt>Orders, {period.name}</dt><dd><CountUp value={charts.orders} /></dd><p>Every order placed</p></div>
          <div><dt>Products on sale</dt><dd><CountUp value={live.n} /></dd><p>Approved and live</p></div>
          <div><dt>Reseller shops</dt><dd><CountUp value={s.n} /></dd><p>{u.n} account{u.n === 1 ? "" : "s"} in all</p></div>
        </dl>
      </section>

      <section className="rv-pipe" aria-label="Needs your attention">
        {([
          { icon: "receipt", label: "Orders to confirm", n: toConfirm.n, href: "/admin/orders?tab=confirm" },
          { icon: "store", label: "Shops to approve", n: pending.n, href: "/admin/sellers?status=pending_approval" },
          { icon: "truck", label: "Suppliers to review", n: orgQueue.n, href: "/admin/suppliers?status=under_review" },
          { icon: "box", label: "Products to review", n: prodQueue.n, href: "/admin/products?status=pending_review" },
        ]).map((p) => (
          <Link key={p.label} href={p.href} data-tone={p.n ? "wait" : "ok"} data-zero={p.n === 0}>
            <span className="rv-pipe__icon"><Icon id={p.n ? p.icon : "check"} size={20} /></span>
            <span className="rv-pipe__n"><CountUp value={p.n} /></span>
            <span className="rv-pipe__l">{p.label}</span>
          </Link>
        ))}
      </section>

      <section aria-labelledby="ov-h" className="ad-sales">
        <div className="ov-head">
          <h2 id="ov-h">Sales and orders</h2>
          <nav className="p-tabs" aria-label="Period">
            {(Object.keys(RANGES) as Range[]).map((k) => <Link key={k} href={`/admin?range=${k}`} scroll={false} aria-current={k === range ? "page" : undefined}>{RANGES[k].label}</Link>)}
          </nav>
        </div>
        {charts.sample && <p className="s-note ov-sample"><span><b>There are no orders yet.</b> The charts marked “Sample data” show made-up figures. They switch to your real sales with the first order.</span></p>}
        <div className="rv-grid">
          <div className="rv-card" key={`s-${range}`}>
            <header><div><p className="rv-k">Sales, {period.name}</p><h2 className="ad-total">{formatLkr(charts.salesCents)}</h2></div>{charts.sample && <span className="rv-pill" data-tone="wait">Sample data</span>}</header>
            {charts.salesCents > 0 ? <TimeColumns data={charts.sales} unit="lkr" title={`Sales, ${period.name}`} when={period.days === 1 ? "Day" : "Week"} /> : <p className="ov-none">No sales in the {period.name}.</p>}
          </div>
          <div className="rv-card" key={`o-${range}`}>
            <header><div><p className="rv-k">Orders, {period.name}</p><h2 className="ad-total">{charts.orders.toLocaleString("en-LK")}</h2></div>{charts.sample && <span className="rv-pill" data-tone="wait">Sample data</span>}</header>
            {charts.orders > 0 ? <TimeColumns data={charts.placed} unit="orders" title={`Orders, ${period.name}`} when={period.days === 1 ? "Day" : "Week"} /> : <p className="ov-none">No orders in the {period.name}.</p>}
          </div>
          <div className="rv-card" key={`p-${range}`}>
            <header><div><p className="rv-k">Order status</p><h2>Where those orders are now</h2></div>{charts.sample && <span className="rv-pill" data-tone="wait">Sample data</span>}</header>
            {charts.orders > 0 ? <Pie rows={charts.stages} what="orders" /> : <p className="ov-none">No orders in the {period.name}.</p>}
          </div>
          <div className="rv-card">
            <header><div><p className="rv-k">Catalogue</p><h2>Products on sale, by supplier</h2></div></header>
            {charts.suppliers.length > 0 ? <Pie rows={charts.suppliers} what="products" /> : <p className="ov-none">No products on sale yet.</p>}
          </div>
        </div>
      </section>

      <div className="rv-grid">
        <section className="rv-card" aria-labelledby="ad-people">
          <header><div><p className="rv-k">Platform</p><h2 id="ad-people">At a glance</h2></div></header>
          <ol className="rv-best">
            {people.map((p, k) => (
              <li key={p.label} style={{ ["--w" as string]: p.n / peopleTop, ["--i" as string]: k }}>
                <span className="rv-best__ph"><Icon id={p.icon} size={18} /></span>
                <div><Link href={p.href}><b>{p.label}</b></Link><i aria-hidden="true" /></div>
                <em><CountUp value={p.n} /></em>
              </li>
            ))}
          </ol>
        </section>

        <section className="rv-card rv-recent" aria-labelledby="ad-recent">
          <header><div><p className="rv-k">Recent activity</p><h2 id="ad-recent">Latest orders</h2></div>{latest.length > 0 && <Link href="/admin/orders" className="rv-more">All orders →</Link>}</header>
          {latest.length === 0 ? (
            <div className="rv-empty"><span><Icon id="receipt" size={24} /></span><p>No orders yet. New orders show here.</p></div>
          ) : (
            <ul className="rv-orders">
              {latest.map((o, k) => {
                const [label, tone] = STATUS[o.status] ?? [o.status, "wait"];
                return (
                  <li key={o.id} style={{ ["--i" as string]: k }}>
                    <Link href={`/admin/orders/${o.id}`}>
                      <span className="rv-orders__av">{(o.customerName || "?").slice(0, 1).toUpperCase()}</span>
                      <span className="rv-orders__who"><b>{o.customerName}</b><small>{o.reference} · {o.shop ?? "Gloma Online"} · {ago(new Date(o.placedAt))}</small></span>
                      <span className="rv-pill" data-tone={tone}>{label}</span>
                      <span className="rv-orders__amt"><b>{formatLkr(o.totalCents)}</b></span>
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
