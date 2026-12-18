import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { requirePermission } from "@/server/auth/session";
import { sellerShops } from "@/server/auth/current";
import { getDb } from "@/server/db/client";
import { orderFinancials, orderItems, orders } from "@/server/db/schema";
import { getAccountBalances } from "@/server/finance/service";

export const dynamic = "force-dynamic";

const fmt = (cents: number) =>
  `Rs. ${(cents / 100).toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default async function SellerHome() {
  const auth = await requirePermission("seller.access", "/seller");
  const [shop] = await sellerShops(auth);

  if (!shop) {
    return (
      <div style={{ padding: "2rem" }}>
        <h1>Reseller hub</h1>
        <p style={{ color: "var(--muted)", marginTop: ".5rem" }}>No shop is linked to this account yet.</p>
      </div>
    );
  }

  const db = await getDb();
  const [balances, [orderStats], topProducts, recentOrders] = await Promise.all([
    getAccountBalances(db, "shop", shop.id),
    db
      .select({
        totalOrders: sql<number>`count(*)::int`,
        deliveredOrders: sql<number>`count(*) filter (where ${orders.status} in ('delivered', 'completed'))::int`,
        pendingOrders: sql<number>`count(*) filter (where ${orders.status} in ('pending_confirmation', 'out_of_stock'))::int`,
        activeOrders: sql<number>`count(*) filter (where ${orders.status} in ('stock_reserved', 'processing', 'packed', 'ready_for_dispatch', 'dispatched', 'in_transit', 'out_for_delivery'))::int`,
        returnedOrders: sql<number>`count(*) filter (where ${orders.status} in ('delivery_failed', 'returning', 'returned', 'refunded'))::int`,
        grossSalesCents: sql<number>`coalesce(sum(${orders.totalCents}) filter (where ${orders.status} not in ('cancelled', 'refunded')), 0)::bigint`,
      })
      .from(orders)
      .where(eq(orders.shopId, shop.id)),
    db
      .select({
        productName: orderItems.productName,
        sku: orderItems.sku,
        unitsSold: sql<number>`sum(${orderItems.qty})::int`,
        salesCents: sql<number>`sum(${orderItems.unitPriceCents} * ${orderItems.qty})::bigint`,
        grossMarginCents: sql<number>`sum((${orderItems.unitPriceCents} - ${orderItems.unitSmartCents}) * ${orderItems.qty})::bigint`,
      })
      .from(orderItems)
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(eq(orders.shopId, shop.id))
      .groupBy(orderItems.productName, orderItems.sku)
      .orderBy(desc(sql`sum(${orderItems.qty})`))
      .limit(8),
    db
      .select({
        id: orders.id,
        reference: orders.reference,
        customerName: orders.customerName,
        status: orders.status,
        totalCents: orders.totalCents,
        placedAt: orders.placedAt,
        sellerEstimatedCents: orderFinancials.sellerEstimatedCents,
      })
      .from(orders)
      .leftJoin(orderFinancials, eq(orderFinancials.orderId, orders.id))
      .where(eq(orders.shopId, shop.id))
      .orderBy(desc(orders.placedAt))
      .limit(8),
  ]);

  const stats = orderStats ?? {
    totalOrders: 0,
    deliveredOrders: 0,
    pendingOrders: 0,
    activeOrders: 0,
    returnedOrders: 0,
    grossSalesCents: 0,
  };

  return (
    <div style={{ display: "grid", gap: "1.6rem" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "end", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <p className="s-label">Reseller overview · {shop.name}</p>
          <h1 style={{ fontSize: "clamp(1.7rem, 3vw, 2.3rem)", fontWeight: 600, marginTop: ".3rem" }}>Sales &amp; earnings dashboard</h1>
          <p style={{ color: "var(--muted)", marginTop: ".25rem" }}>
            Public shop link:{" "}
            <Link href={`/s/${shop.handle}`} style={{ textDecoration: "underline", color: "var(--ink)" }}>
              /s/{shop.handle}
            </Link>
          </p>
        </div>
        <div style={{ display: "flex", gap: ".6rem", flexWrap: "wrap" }}>
          <Link href="/seller/orders/new" className="s-btn s-btn--blue s-btn--sm">+ Create order</Link>
          <Link href="/seller/products" className="s-btn s-btn--ink s-btn--sm">Browse products</Link>
          <Link href="/seller/payouts" className="s-btn s-btn--line s-btn--sm">Withdraw earnings</Link>
        </div>
      </header>

      {/* Primary KPIs (PDF §08) */}
      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem" }}>
        {[
          { label: "Available earnings", value: fmt(balances.availableCents), sub: "Ready to withdraw", accent: true },
          { label: "Pending earnings", value: fmt(balances.pendingCents), sub: "Delivered, awaiting COD bank match" },
          { label: "Total orders", value: String(stats.totalOrders), sub: `${stats.pendingOrders} to confirm · ${stats.activeOrders} in progress` },
          { label: "Delivered orders", value: String(stats.deliveredOrders), sub: `${fmt(Number(stats.grossSalesCents))} total sales` },
        ].map((k) => (
          <div
            key={k.label}
            style={{
              background: k.accent ? "var(--ink)" : "var(--card)",
              color: k.accent ? "#fff" : "var(--ink)",
              border: "1px solid var(--rule)",
              borderRadius: 18,
              padding: "1.2rem 1.3rem",
            }}
          >
            <p className="s-label" style={{ color: k.accent ? "#e7b963" : "var(--muted)" }}>{k.label}</p>
            <p className="mono" style={{ fontSize: "1.55rem", fontWeight: 600, margin: ".45rem 0 .2rem" }}>{k.value}</p>
            <p style={{ fontSize: ".82rem", opacity: 0.78 }}>{k.sub}</p>
          </div>
        ))}
      </section>

      {/* Order Pipeline */}
      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: ".8rem" }}>
        {[
          { label: "To confirm", value: stats.pendingOrders, href: "/seller/orders" },
          { label: "Processing & transit", value: stats.activeOrders, href: "/seller/orders" },
          { label: "Delivered & settled", value: stats.deliveredOrders, href: "/seller/orders" },
          { label: "Returns / failed", value: stats.returnedOrders, href: "/seller/orders" },
          { label: "Total withdrawn", value: fmt(balances.withdrawnCents), href: "/seller/payouts" },
        ].map((p) => (
          <Link
            key={p.label}
            href={p.href}
            style={{
              background: "var(--card)",
              border: "1px solid var(--rule)",
              borderRadius: 14,
              padding: ".95rem 1.1rem",
              display: "grid",
              gap: ".25rem",
            }}
          >
            <span className="s-label">{p.label}</span>
            <span className="mono" style={{ fontSize: "1.2rem", fontWeight: 600 }}>{p.value}</span>
          </Link>
        ))}
      </section>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "1.2rem" }}>
        {/* Top Products Sales Report */}
        <section style={{ background: "var(--card)", border: "1px solid var(--rule)", borderRadius: 18, padding: "1.25rem" }}>
          <p className="s-label">Sales report</p>
          <h2 style={{ fontSize: "1.15rem", fontWeight: 600, margin: ".25rem 0 .9rem" }}>Best-selling products</h2>
          {topProducts.length === 0 ? (
            <p style={{ color: "var(--muted)" }}>No product sales yet. Share products from your shop to start earning.</p>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: ".88rem" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--rule)", textAlign: "left", color: "var(--muted)" }}>
                  <th style={{ padding: ".45rem .35rem" }}>Product</th>
                  <th style={{ padding: ".45rem .35rem", textAlign: "right" }}>Units</th>
                  <th style={{ padding: ".45rem .35rem", textAlign: "right" }}>Gross margin</th>
                </tr>
              </thead>
              <tbody>
                {topProducts.map((p) => (
                  <tr key={p.sku} style={{ borderBottom: "1px solid var(--rule)" }}>
                    <td style={{ padding: ".55rem .35rem" }}>
                      <b>{p.productName}</b>
                      <div className="mono" style={{ fontSize: ".76rem", color: "var(--muted)" }}>{p.sku}</div>
                    </td>
                    <td className="mono" style={{ padding: ".55rem .35rem", textAlign: "right" }}>{p.unitsSold}</td>
                    <td className="mono" style={{ padding: ".55rem .35rem", textAlign: "right", color: "var(--good)" }}>
                      {fmt(Number(p.grossMarginCents))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {/* Recent Orders */}
        <section style={{ background: "var(--card)", border: "1px solid var(--rule)", borderRadius: 18, padding: "1.25rem" }}>
          <p className="s-label">Recent activity</p>
          <h2 style={{ fontSize: "1.15rem", fontWeight: 600, margin: ".25rem 0 .9rem" }}>Latest orders</h2>
          {recentOrders.length === 0 ? (
            <p style={{ color: "var(--muted)" }}>No orders yet.</p>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: ".88rem" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--rule)", textAlign: "left", color: "var(--muted)" }}>
                  <th style={{ padding: ".45rem .35rem" }}>Order</th>
                  <th style={{ padding: ".45rem .35rem" }}>Status</th>
                  <th style={{ padding: ".45rem .35rem", textAlign: "right" }}>Est. profit</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((o) => (
                  <tr key={o.id} style={{ borderBottom: "1px solid var(--rule)" }}>
                    <td style={{ padding: ".55rem .35rem" }}>
                      <Link href={`/seller/orders/${o.id}`} className="mono" style={{ fontWeight: 600, textDecoration: "underline" }}>
                        {o.reference}
                      </Link>
                      <div style={{ fontSize: ".78rem", color: "var(--muted)" }}>{o.customerName}</div>
                    </td>
                    <td className="mono" style={{ padding: ".55rem .35rem", fontSize: ".8rem" }}>{o.status}</td>
                    <td className="mono" style={{ padding: ".55rem .35rem", textAlign: "right" }}>
                      {o.sellerEstimatedCents != null ? fmt(o.sellerEstimatedCents) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  );
}
