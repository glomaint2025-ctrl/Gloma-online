"use client";

import { useActionState } from "react";
import {
  approveWithdrawalAction, reconcileOrderAction, rejectWithdrawalAction, reviewWithdrawalAction,
  type ActionState,
} from "@/server/finance/actions";

const fmt = (cents: number) =>
  `Rs. ${(cents / 100).toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

type ReconcileRow = {
  id: string;
  reference: string;
  customerName: string;
  totalCents: number;
  codAmountCents: number;
  sellerEstimatedCents: number;
  supplierCostCents: number;
  platformMarginCents: number;
};

type AdminWithdrawalRow = {
  id: string;
  ownerType: string;
  ownerName: string;
  amountCents: number;
  status: string;
  bankReference: string | null;
  rejectionReason: string | null;
  reviewedBy: string | null;
  createdAt: string;
  bankName: string;
  branchName: string;
  accountName: string;
  accountNumber: string;
  requesterName: string;
  requesterEmail: string;
};

function ReconcileForm({ orderId }: { orderId: string }) {
  const [state, action, busy] = useActionState<ActionState, FormData>(reconcileOrderAction, {});
  return (
    <form action={action} style={{ display: "flex", gap: ".45rem", flexWrap: "wrap", alignItems: "center" }}>
      <input type="hidden" name="orderId" value={orderId} />
      <input
        name="bankReference"
        placeholder="Bank / courier ref"
        required
        style={{ padding: ".45rem .65rem", borderRadius: 8, border: "1px solid var(--rule-strong)", background: "#fff", fontSize: ".84rem", width: 155 }}
      />
      <button type="submit" className="s-btn s-btn--blue s-btn--sm" disabled={busy}>
        {busy ? "Settling…" : "Confirm COD"}
      </button>
      {state.error && <span style={{ color: "var(--bad)", fontSize: ".8rem" }}>{state.error}</span>}
    </form>
  );
}

function WithdrawalActions({ row }: { row: AdminWithdrawalRow }) {
  const [revState, revAction, revBusy] = useActionState<ActionState, FormData>(reviewWithdrawalAction, {});
  const [appState, appAction, appBusy] = useActionState<ActionState, FormData>(approveWithdrawalAction, {});
  const [rejState, rejAction, rejBusy] = useActionState<ActionState, FormData>(rejectWithdrawalAction, {});

  if (row.status === "paid") {
    return <span className="mono" style={{ color: "var(--good)", fontSize: ".84rem" }}>Paid · {row.bankReference}</span>;
  }
  if (row.status === "rejected") {
    return <span style={{ color: "var(--bad)", fontSize: ".84rem" }}>Rejected: {row.rejectionReason}</span>;
  }

  return (
    <div style={{ display: "grid", gap: ".45rem" }}>
      {row.status === "pending_review" && (
        <form action={revAction} style={{ display: "flex", gap: ".45rem", alignItems: "center" }}>
          <input type="hidden" name="withdrawalId" value={row.id} />
          <button type="submit" className="s-btn s-btn--ink s-btn--sm" disabled={revBusy}>
            {revBusy ? "Reviewing…" : "1. Mark reviewed"}
          </button>
          {revState.error && <span style={{ color: "var(--bad)", fontSize: ".8rem" }}>{revState.error}</span>}
        </form>
      )}
      {row.status === "reviewed" && (
        <form action={appAction} style={{ display: "flex", gap: ".45rem", flexWrap: "wrap", alignItems: "center" }}>
          <input type="hidden" name="withdrawalId" value={row.id} />
          <input
            name="bankReference"
            placeholder="Bank transfer ref"
            required
            style={{ padding: ".42rem .6rem", borderRadius: 8, border: "1px solid var(--rule-strong)", background: "#fff", fontSize: ".82rem", width: 150 }}
          />
          <button type="submit" className="s-btn s-btn--blue s-btn--sm" disabled={appBusy}>
            {appBusy ? "Paying…" : "2. Approve & Pay"}
          </button>
          {appState.error && <span style={{ color: "var(--bad)", fontSize: ".8rem" }}>{appState.error}</span>}
        </form>
      )}
      <form action={rejAction} style={{ display: "flex", gap: ".4rem", flexWrap: "wrap", alignItems: "center" }}>
        <input type="hidden" name="withdrawalId" value={row.id} />
        <input
          name="reason"
          placeholder="Rejection reason"
          required
          style={{ padding: ".38rem .55rem", borderRadius: 8, border: "1px solid var(--rule-strong)", background: "#fff", fontSize: ".8rem", width: 150 }}
        />
        <button type="submit" className="s-btn s-btn--line s-btn--sm" disabled={rejBusy}>
          Reject
        </button>
        {rejState.error && <span style={{ color: "var(--bad)", fontSize: ".8rem" }}>{rejState.error}</span>}
      </form>
    </div>
  );
}

export default function AdminFinanceView({
  summary,
  awaitingReconciliation,
  withdrawals,
}: {
  summary: {
    deliveredCount: number;
    deliveredCodCents: number;
    reconciledCount: number;
    reconciledSalesCents: number;
    platformRevenueCents: number;
    openWithdrawalsCount: number;
    openWithdrawalsCents: number;
    paidWithdrawalsCents: number;
  };
  awaitingReconciliation: ReconcileRow[];
  withdrawals: AdminWithdrawalRow[];
}) {
  return (
    <div style={{ display: "grid", gap: "1.6rem" }}>
      <header>
        <p className="s-label">Finance &amp; settlements</p>
        <h1 style={{ fontSize: "clamp(1.7rem, 3vw, 2.3rem)", fontWeight: 600, marginTop: ".3rem" }}>COD reconciliation &amp; payouts</h1>
        <p style={{ color: "var(--muted)", marginTop: ".35rem" }}>
          Confirm courier COD bank deposits to release reseller and supplier earnings, then process withdrawals with two-step finance approval.
        </p>
      </header>

      {/* Financial Report KPIs */}
      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(195px, 100%), 1fr))", gap: "1rem" }}>
        {[
          { label: "Platform fee revenue", value: fmt(summary.platformRevenueCents), sub: `${summary.reconciledCount} settled orders`, accent: true },
          { label: "Awaiting COD bank match", value: fmt(summary.deliveredCodCents), sub: `${summary.deliveredCount} delivered orders` },
          { label: "Settled order volume", value: fmt(summary.reconciledSalesCents), sub: "Completed orders" },
          { label: "Open withdrawal queue", value: fmt(summary.openWithdrawalsCents), sub: `${summary.openWithdrawalsCount} requests` },
          { label: "Total payouts sent", value: fmt(summary.paidWithdrawalsCents), sub: "Transferred to banks" },
        ].map((k) => (
          <div
            key={k.label}
            style={{
              background: k.accent ? "var(--ink)" : "var(--card)",
              color: k.accent ? "#fff" : "var(--ink)",
              border: "1px solid var(--rule)",
              borderRadius: 18,
              padding: "1.1rem 1.25rem",
            }}
          >
            <p className="s-label" style={{ color: k.accent ? "#e7b963" : "var(--muted)" }}>{k.label}</p>
            <p className="mono" style={{ fontSize: "1.4rem", fontWeight: 600, margin: ".4rem 0 .2rem" }}>{k.value}</p>
            <p style={{ fontSize: ".8rem", opacity: 0.78 }}>{k.sub}</p>
          </div>
        ))}
      </section>

      {/* COD Bank Reconciliation */}
      <section style={{ background: "var(--card)", border: "1px solid var(--rule)", borderRadius: 18, padding: "1.3rem" }}>
        <p className="s-label">Step 1 · Courier COD bank confirmation</p>
        <h2 style={{ fontSize: "1.15rem", fontWeight: 600, margin: ".3rem 0 .9rem" }}>Delivered orders awaiting COD settlement ({awaitingReconciliation.length})</h2>
        {awaitingReconciliation.length === 0 ? (
          <p style={{ color: "var(--muted)" }}>All delivered orders are reconciled.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: ".88rem" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--rule)", textAlign: "left", color: "var(--muted)" }}>
                  <th style={{ padding: ".5rem" }}>Order</th>
                  <th style={{ padding: ".5rem" }}>COD Total</th>
                  <th style={{ padding: ".5rem" }}>Supplier</th>
                  <th style={{ padding: ".5rem" }}>Reseller</th>
                  <th style={{ padding: ".5rem" }}>Gloma Fee</th>
                  <th style={{ padding: ".5rem" }}>Confirm bank deposit</th>
                </tr>
              </thead>
              <tbody>
                {awaitingReconciliation.map((o) => (
                  <tr key={o.id} style={{ borderBottom: "1px solid var(--rule)" }}>
                    <td className="mono" style={{ padding: ".6rem .5rem", fontWeight: 600 }}>{o.reference}<br /><span style={{ fontWeight: 400, color: "var(--muted)", fontSize: ".8rem" }}>{o.customerName}</span></td>
                    <td className="mono" style={{ padding: ".6rem .5rem" }}>{fmt(o.codAmountCents)}</td>
                    <td className="mono" style={{ padding: ".6rem .5rem" }}>{fmt(o.supplierCostCents)}</td>
                    <td className="mono" style={{ padding: ".6rem .5rem" }}>{fmt(o.sellerEstimatedCents)}</td>
                    <td className="mono" style={{ padding: ".6rem .5rem" }}>{fmt(o.platformMarginCents)}</td>
                    <td style={{ padding: ".6rem .5rem" }}><ReconcileForm orderId={o.id} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Dual-Approved Withdrawals Queue */}
      <section style={{ background: "var(--card)", border: "1px solid var(--rule)", borderRadius: 18, padding: "1.3rem" }}>
        <p className="s-label">Step 2 · Dual-approval withdrawals</p>
        <h2 style={{ fontSize: "1.15rem", fontWeight: 600, margin: ".3rem 0 .9rem" }}>Withdrawal requests ({withdrawals.length})</h2>
        {withdrawals.length === 0 ? (
          <p style={{ color: "var(--muted)" }}>No withdrawal requests yet.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: ".88rem" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--rule)", textAlign: "left", color: "var(--muted)" }}>
                  <th style={{ padding: ".5rem" }}>Date / Account</th>
                  <th style={{ padding: ".5rem" }}>Amount</th>
                  <th style={{ padding: ".5rem" }}>Bank details</th>
                  <th style={{ padding: ".5rem" }}>Status</th>
                  <th style={{ padding: ".5rem" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {withdrawals.map((w) => (
                  <tr key={w.id} style={{ borderBottom: "1px solid var(--rule)", verticalAlign: "top" }}>
                    <td style={{ padding: ".65rem .5rem" }}>
                      <b>{w.ownerName}</b> <span className="mono" style={{ fontSize: ".78rem", color: "var(--muted)" }}>({w.ownerType})</span>
                      <div style={{ fontSize: ".8rem", color: "var(--muted)" }}>{w.requesterName} · {w.createdAt.slice(0, 10)}</div>
                    </td>
                    <td className="mono" style={{ padding: ".65rem .5rem", fontWeight: 600 }}>{fmt(w.amountCents)}</td>
                    <td style={{ padding: ".65rem .5rem", fontSize: ".84rem" }}>
                      {w.bankName} ({w.branchName})<br />
                      {w.accountName} · <span className="mono">{w.accountNumber}</span>
                    </td>
                    <td className="mono" style={{ padding: ".65rem .5rem", fontSize: ".82rem" }}>{w.status}</td>
                    <td style={{ padding: ".65rem .5rem" }}><WithdrawalActions row={w} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
