import type { Metadata } from "next";
import Link from "next/link";
import { requirePermission } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { getFakeOrderRiskReport, getStockDemandForecast, getSupplierPerformance } from "@/server/ai/service";

export const metadata: Metadata = { title: "AI Insights" };
export const dynamic = "force-dynamic";

const fmt = (cents: number) =>
  `Rs. ${(cents / 100).toLocaleString("en-LK", { maximumFractionDigits: 0 })}`;

export default async function AdminAiPage() {
  await requirePermission("admin.access", "/admin/ai");
  const db = await getDb();
  const [risks, suppliers, forecast] = await Promise.all([
    getFakeOrderRiskReport(db),
    getSupplierPerformance(db),
    getStockDemandForecast(db),
  ]);

  const highRiskCount = risks.filter((r) => r.level === "high").length;

  return (
    <div style={{ display: "grid", gap: "1.6rem" }}>
      <header>
        <p className="s-label">AI &amp; Automation Intelligence (PDF §18)</p>
        <h1 style={{ fontSize: "clamp(1.7rem, 3vw, 2.3rem)", fontWeight: 600, marginTop: ".3rem" }}>Risk detection, supplier scorecards &amp; stock forecast</h1>
        <p style={{ color: "var(--muted)", marginTop: ".3rem" }}>
          Automated signals computed from live Gloma Online orders, courier outcomes, and 30-day inventory velocity.
        </p>
      </header>

      {/* Fake Order Risk Detection */}
      <section style={{ background: "var(--card)", border: "1px solid var(--rule)", borderRadius: 18, padding: "1.3rem" }}>
        <p className="s-label">Fraud protection · {highRiskCount} high-risk order(s)</p>
        <h2 style={{ fontSize: "1.15rem", fontWeight: 600, margin: ".25rem 0 .9rem" }}>Fake COD order risk detection</h2>
        {risks.length === 0 ? (
          <p style={{ color: "var(--muted)" }}>No orders to score yet.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: ".88rem" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--rule)", textAlign: "left", color: "var(--muted)" }}>
                  <th style={{ padding: ".5rem" }}>Order</th>
                  <th style={{ padding: ".5rem" }}>COD Total</th>
                  <th style={{ padding: ".5rem" }}>Risk score</th>
                  <th style={{ padding: ".5rem" }}>Signals</th>
                </tr>
              </thead>
              <tbody>
                {risks.slice(0, 15).map((r) => (
                  <tr key={r.id} style={{ borderBottom: "1px solid var(--rule)" }}>
                    <td style={{ padding: ".6rem .5rem" }}>
                      <Link href={`/admin/orders/${r.id}`} className="mono" style={{ fontWeight: 600, textDecoration: "underline" }}>
                        {r.reference}
                      </Link>
                      <div style={{ fontSize: ".78rem", color: "var(--muted)" }}>{r.customerName} · {r.district}</div>
                    </td>
                    <td className="mono" style={{ padding: ".6rem .5rem" }}>{fmt(r.codAmountCents)}</td>
                    <td className="mono" style={{
                      padding: ".6rem .5rem",
                      fontWeight: 600,
                      color: r.level === "high" ? "var(--bad)" : r.level === "medium" ? "var(--blue-700)" : "var(--good)",
                    }}>
                      {r.score}/100 ({r.level})
                    </td>
                    <td style={{ padding: ".6rem .5rem", fontSize: ".83rem", color: "var(--muted)" }}>
                      {r.reasons.length ? r.reasons.join(" · ") : "Normal COD order"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(320px, 100%), 1fr))", gap: "1.2rem" }}>
        {/* Supplier Performance */}
        <section style={{ background: "var(--card)", border: "1px solid var(--rule)", borderRadius: 18, padding: "1.3rem" }}>
          <p className="s-label">Fulfilment quality</p>
          <h2 style={{ fontSize: "1.15rem", fontWeight: 600, margin: ".25rem 0 .9rem" }}>Supplier performance</h2>
          {suppliers.length === 0 ? (
            <p style={{ color: "var(--muted)" }}>No supplier data yet.</p>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: ".86rem" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--rule)", textAlign: "left", color: "var(--muted)" }}>
                  <th style={{ padding: ".45rem" }}>Supplier</th>
                  <th style={{ padding: ".45rem", textAlign: "right" }}>Parcels</th>
                  <th style={{ padding: ".45rem", textAlign: "right" }}>Delivered</th>
                  <th style={{ padding: ".45rem", textAlign: "right" }}>Failed</th>
                </tr>
              </thead>
              <tbody>
                {suppliers.map((s) => (
                  <tr key={s.organizationId} style={{ borderBottom: "1px solid var(--rule)" }}>
                    <td style={{ padding: ".55rem .45rem", fontWeight: 600 }}>{s.name}</td>
                    <td className="mono" style={{ padding: ".55rem .45rem", textAlign: "right" }}>{s.totalParcels}</td>
                    <td className="mono" style={{ padding: ".55rem .45rem", textAlign: "right", color: "var(--good)" }}>{s.delivered}</td>
                    <td className="mono" style={{ padding: ".55rem .45rem", textAlign: "right", color: s.failed > 0 ? "var(--bad)" : "var(--muted)" }}>{s.failed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {/* Stock Demand Forecast */}
        <section style={{ background: "var(--card)", border: "1px solid var(--rule)", borderRadius: 18, padding: "1.3rem" }}>
          <p className="s-label">30-day velocity</p>
          <h2 style={{ fontSize: "1.15rem", fontWeight: 600, margin: ".25rem 0 .9rem" }}>Stock demand forecast</h2>
          {forecast.length === 0 ? (
            <p style={{ color: "var(--muted)" }}>No approved SKUs yet.</p>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: ".86rem" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--rule)", textAlign: "left", color: "var(--muted)" }}>
                  <th style={{ padding: ".45rem" }}>SKU</th>
                  <th style={{ padding: ".45rem", textAlign: "right" }}>Stock</th>
                  <th style={{ padding: ".45rem", textAlign: "right" }}>Sold 30d</th>
                  <th style={{ padding: ".45rem", textAlign: "right" }}>Est. days</th>
                </tr>
              </thead>
              <tbody>
                {forecast.slice(0, 15).map((f) => (
                  <tr key={f.variantId} style={{ borderBottom: "1px solid var(--rule)" }}>
                    <td style={{ padding: ".55rem .45rem" }}>
                      <b>{f.productName}</b>
                      <div className="mono" style={{ fontSize: ".75rem", color: "var(--muted)" }}>{f.sku}</div>
                    </td>
                    <td className="mono" style={{ padding: ".55rem .45rem", textAlign: "right" }}>{f.available}</td>
                    <td className="mono" style={{ padding: ".55rem .45rem", textAlign: "right" }}>{f.sold30d}</td>
                    <td className="mono" style={{
                      padding: ".55rem .45rem",
                      textAlign: "right",
                      color: f.daysLeft !== null && f.daysLeft <= 7 ? "var(--bad)" : "var(--ink)",
                    }}>
                      {f.daysLeft !== null ? `${f.daysLeft}d` : "—"}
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
