import Link from "next/link";
import { count, eq, inArray } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import { disputes, orders, organizations, products, returnCases, shops, users } from "@/server/db/schema";
import { requirePermission } from "@/server/auth/session";
import { adminDashboardFor } from "@/server/admin/access";
import { getAdminFinanceSummary } from "@/server/finance/service";
import { formatLkr } from "@/server/lib/money";
import { overviewCharts, RANGES, rangeOf, type Range } from "@/server/admin/overview";
import { Pie, TimeColumns } from "@/components/admin/OverviewCharts";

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
  const [charts, [u], [s], [pending], [orgs], [orgQueue], [prodQueue]] = await Promise.all([
    overviewCharts(db, range),
    db.select({ n: count() }).from(users),
    db.select({ n: count() }).from(shops),
    db.select({ n: count() }).from(shops).where(eq(shops.status, "pending_approval")),
    db.select({ n: count() }).from(organizations),
    db.select({ n: count() }).from(organizations).where(eq(organizations.status, "under_review")),
    db.select({ n: count() }).from(products).where(eq(products.status, "pending_review")),
  ]);
  return (
    <>
      <p className="s-label">Platform</p>
      <h1 style={{ fontSize: "clamp(1.8rem,4vw,2.6rem)", fontWeight: 600, letterSpacing: "-.03em" }}>Admin overview</h1>
      <p style={{ color: "var(--muted)", marginTop: ".4rem" }}>Live counts from the platform database.</p>
      <div className="p-stats">
        <div className="p-stat"><span>Accounts</span><b>{u.n}</b></div>
        <div className="p-stat"><span>Reseller shops</span><b>{s.n}</b></div>
        <Link className="p-stat" href="/admin/sellers?status=pending_approval"><span>Shops awaiting approval →</span><b>{pending.n}</b></Link>
        <div className="p-stat"><span>Supplier organisations</span><b>{orgs.n}</b></div>
        <Link className="p-stat" href="/admin/suppliers?status=under_review"><span>Suppliers to review →</span><b>{orgQueue.n}</b></Link>
        <Link className="p-stat" href="/admin/products?status=pending_review"><span>Products to review →</span><b>{prodQueue.n}</b></Link>
      </div>
      <section aria-labelledby="ov-h">
        <div className="ov-head">
          <h2 id="ov-h">Sales and orders</h2>
          <nav className="p-tabs" aria-label="Period">
            {(Object.keys(RANGES) as Range[]).map((k) => <Link key={k} href={`/admin?range=${k}`} scroll={false} aria-current={k === range ? "page" : undefined}>{RANGES[k].label}</Link>)}
          </nav>
        </div>
        {charts.sample && <p className="s-note ov-sample"><span><b>There are no orders yet.</b> The charts marked “Sample data” show made-up figures. They switch to your real sales with the first order.</span></p>}
        <div className="ov-grid">
          <div className="p-card">
            <h3>Sales, {period.name} {charts.sample && <span className="p-pill p-pill--warn">Sample data</span>}</h3>
            <b className="ov-total">{formatLkr(charts.salesCents)}</b>
            <p className="ov-note">Without delivery, cancelled or returned orders.</p>
            {charts.salesCents > 0 ? <TimeColumns data={charts.sales} unit="lkr" title={`Sales, ${period.name}`} when={period.days === 1 ? "Day" : "Week"} /> : <p className="ov-none">No sales in the {period.name}.</p>}
          </div>
          <div className="p-card">
            <h3>Orders, {period.name} {charts.sample && <span className="p-pill p-pill--warn">Sample data</span>}</h3>
            <b className="ov-total">{charts.orders}</b>
            <p className="ov-note">Every order placed, including ones cancelled later.</p>
            {charts.orders > 0 ? <TimeColumns data={charts.placed} unit="orders" title={`Orders, ${period.name}`} when={period.days === 1 ? "Day" : "Week"} /> : <p className="ov-none">No orders in the {period.name}.</p>}
          </div>
          <div className="p-card">
            <h3>Where those orders are now {charts.sample && <span className="p-pill p-pill--warn">Sample data</span>}</h3>
            {charts.orders > 0 ? <Pie rows={charts.stages} what="orders" /> : <p className="ov-none">No orders in the {period.name}.</p>}
          </div>
          <div className="p-card">
            <h3>Products on sale now, by supplier</h3>
            {charts.suppliers.length > 0 ? <Pie rows={charts.suppliers} what="products" /> : <p className="ov-none">No products on sale yet.</p>}
          </div>
        </div>
      </section>
    </>
  );
}
