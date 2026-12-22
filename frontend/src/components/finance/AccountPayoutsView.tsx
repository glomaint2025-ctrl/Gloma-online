"use client";

import { useActionState, useId } from "react";
import type { ActionState } from "@/server/finance/actions";
import type { AccountBalances } from "@/server/finance/service";

type BankInfo = {
  bankName: string;
  branchName: string;
  accountName: string;
  accountNumber: string;
} | null;

type WithdrawalRow = {
  id: string;
  amountCents: number;
  status: string;
  bankReference: string | null;
  rejectionReason: string | null;
  createdAt: string;
  paidAt: string | null;
  bankName: string;
  accountNumber: string;
};

type LedgerRow = {
  id: string;
  bucket: string;
  kind: string;
  amountCents: number;
  note: string | null;
  createdAt: string;
};

const fmt = (cents: number) =>
  `Rs. ${(cents / 100).toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const STATUS_LABEL: Record<string, string> = {
  pending_review: "Pending finance review",
  reviewed: "Reviewed — awaiting final approval",
  paid: "Paid",
  rejected: "Rejected",
};

export default function AccountPayoutsView({
  title,
  subtitle,
  balances,
  bank,
  withdrawals,
  ledger,
  saveBankAction,
  requestWithdrawalAction,
}: {
  title: string;
  subtitle: string;
  balances: AccountBalances;
  bank: BankInfo;
  withdrawals: WithdrawalRow[];
  ledger: LedgerRow[];
  saveBankAction: (state: ActionState, fd: FormData) => Promise<ActionState>;
  requestWithdrawalAction: (state: ActionState, fd: FormData) => Promise<ActionState>;
}) {
  const [bankState, bankFormAction, bankBusy] = useActionState(saveBankAction, {});
  const [wdState, wdFormAction, wdBusy] = useActionState(requestWithdrawalAction, {});
  const idemKey = useId() + "-" + Date.now();

  return (
    <div style={{ display: "grid", gap: "1.6rem" }}>
      <header>
        <p className="s-label">Finance &amp; payouts</p>
        <h1 style={{ fontSize: "clamp(1.7rem, 3vw, 2.3rem)", fontWeight: 600, marginTop: ".3rem" }}>{title}</h1>
        <p style={{ color: "var(--muted)", marginTop: ".35rem" }}>{subtitle}</p>
      </header>

      {/* 5 Balance Buckets (PDF §14) */}
      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(180px, 100%), 1fr))", gap: "1rem" }}>
        {[
          { label: "Available balance", value: balances.availableCents, hint: "Ready to withdraw", accent: true },
          { label: "Pending balance", value: balances.pendingCents, hint: "Delivered, awaiting COD bank settlement" },
          { label: "Hold balance", value: balances.holdCents, hint: "Held for open issues or disputes" },
          { label: "Withdrawal requested", value: balances.withdrawalRequestedCents, hint: "In finance approval queue" },
          { label: "Total withdrawn", value: balances.withdrawnCents, hint: "Paid to your bank account" },
        ].map((b) => (
          <div
            key={b.label}
            style={{
              background: b.accent ? "var(--ink)" : "var(--card)",
              color: b.accent ? "#fff" : "var(--ink)",
              border: "1px solid var(--rule)",
              borderRadius: 18,
              padding: "1.15rem 1.25rem",
            }}
          >
            <p className="s-label" style={{ color: b.accent ? "#e7b963" : "var(--muted)" }}>{b.label}</p>
            <p className="mono" style={{ fontSize: "1.45rem", fontWeight: 600, margin: ".45rem 0 .2rem" }}>{fmt(b.value)}</p>
            <p style={{ fontSize: ".8rem", opacity: 0.78 }}>{b.hint}</p>
          </div>
        ))}
      </section>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))", gap: "1.2rem" }}>
        {/* Request Withdrawal */}
        <section style={{ background: "var(--card)", border: "1px solid var(--rule)", borderRadius: 18, padding: "1.3rem" }}>
          <p className="s-label">Request payout</p>
          <h2 style={{ fontSize: "1.15rem", fontWeight: 600, margin: ".3rem 0 .8rem" }}>Withdraw to bank</h2>
          {!bank && (
            <div className="s-note" style={{ marginBottom: "1rem" }}>
              Save your bank account details first before requesting a withdrawal.
            </div>
          )}
          <form action={wdFormAction} style={{ display: "grid", gap: ".85rem" }}>
            <input type="hidden" name="idempotencyKey" value={idemKey} />
            <label style={{ display: "grid", gap: ".35rem", fontSize: ".9rem" }}>
              <span>Amount (LKR, minimum Rs. 1,000)</span>
              <input
                name="amountLkr"
                type="number"
                min={1000}
                step="0.01"
                max={Math.max(1000, Math.floor(balances.availableCents / 100))}
                defaultValue={balances.availableCents >= 100_000 ? (balances.availableCents / 100).toFixed(2) : ""}
                required
                disabled={!bank || balances.availableCents < 100_000}
                style={{ padding: ".7rem .9rem", borderRadius: 12, border: "1px solid var(--rule-strong)", background: "#fff" }}
              />
            </label>
            {wdState.error && <p style={{ color: "var(--bad)", fontSize: ".88rem" }}>{wdState.error}</p>}
            {wdState.ok && <p style={{ color: "var(--good)", fontSize: ".88rem" }}>Withdrawal request submitted for Finance review.</p>}
            <button
              type="submit"
              className="s-btn s-btn--blue"
              disabled={wdBusy || !bank || balances.availableCents < 100_000}
            >
              {wdBusy ? "Submitting…" : "Request withdrawal"}
            </button>
          </form>
        </section>

        {/* Bank Account Details */}
        <section style={{ background: "var(--card)", border: "1px solid var(--rule)", borderRadius: 18, padding: "1.3rem" }}>
          <p className="s-label">Settlement account</p>
          <h2 style={{ fontSize: "1.15rem", fontWeight: 600, margin: ".3rem 0 .8rem" }}>Bank account details</h2>
          <form action={bankFormAction} style={{ display: "grid", gap: ".75rem" }}>
            <label style={{ display: "grid", gap: ".25rem", fontSize: ".88rem" }}>
              <span>Bank name</span>
              <input name="bankName" defaultValue={bank?.bankName ?? ""} placeholder="e.g. Commercial Bank / Sampath Bank" required style={{ padding: ".65rem .85rem", borderRadius: 10, border: "1px solid var(--rule-strong)", background: "#fff" }} />
            </label>
            <label style={{ display: "grid", gap: ".25rem", fontSize: ".88rem" }}>
              <span>Branch</span>
              <input name="branchName" defaultValue={bank?.branchName ?? ""} placeholder="e.g. Colombo 03" required style={{ padding: ".65rem .85rem", borderRadius: 10, border: "1px solid var(--rule-strong)", background: "#fff" }} />
            </label>
            <label style={{ display: "grid", gap: ".25rem", fontSize: ".88rem" }}>
              <span>Account holder name</span>
              <input name="accountName" defaultValue={bank?.accountName ?? ""} required style={{ padding: ".65rem .85rem", borderRadius: 10, border: "1px solid var(--rule-strong)", background: "#fff" }} />
            </label>
            <label style={{ display: "grid", gap: ".25rem", fontSize: ".88rem" }}>
              <span>Account number</span>
              <input name="accountNumber" defaultValue={bank?.accountNumber ?? ""} required style={{ padding: ".65rem .85rem", borderRadius: 10, border: "1px solid var(--rule-strong)", background: "#fff" }} />
            </label>
            {bankState.error && <p style={{ color: "var(--bad)", fontSize: ".88rem" }}>{bankState.error}</p>}
            {bankState.ok && <p style={{ color: "var(--good)", fontSize: ".88rem" }}>Bank account saved.</p>}
            <button type="submit" className="s-btn s-btn--ink s-btn--sm" disabled={bankBusy}>
              {bankBusy ? "Saving…" : "Save bank account"}
            </button>
          </form>
        </section>
      </div>

      {/* Withdrawal History */}
      <section style={{ background: "var(--card)", border: "1px solid var(--rule)", borderRadius: 18, padding: "1.3rem" }}>
        <p className="s-label">History</p>
        <h2 style={{ fontSize: "1.15rem", fontWeight: 600, margin: ".3rem 0 .9rem" }}>Withdrawal requests</h2>
        {withdrawals.length === 0 ? (
          <p style={{ color: "var(--muted)" }}>No withdrawal requests yet.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: ".9rem" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--rule)", textAlign: "left", color: "var(--muted)" }}>
                  <th style={{ padding: ".55rem .5rem" }}>Date</th>
                  <th style={{ padding: ".55rem .5rem" }}>Amount</th>
                  <th style={{ padding: ".55rem .5rem" }}>Bank</th>
                  <th style={{ padding: ".55rem .5rem" }}>Status</th>
                  <th style={{ padding: ".55rem .5rem" }}>Reference / Note</th>
                </tr>
              </thead>
              <tbody>
                {withdrawals.map((w) => (
                  <tr key={w.id} style={{ borderBottom: "1px solid var(--rule)" }}>
                    <td className="mono" style={{ padding: ".6rem .5rem" }}>{w.createdAt.slice(0, 10)}</td>
                    <td className="mono" style={{ padding: ".6rem .5rem", fontWeight: 600 }}>{fmt(w.amountCents)}</td>
                    <td style={{ padding: ".6rem .5rem" }}>{w.bankName} (••{w.accountNumber.slice(-4)})</td>
                    <td style={{ padding: ".6rem .5rem" }}>{STATUS_LABEL[w.status] ?? w.status}</td>
                    <td style={{ padding: ".6rem .5rem", color: "var(--muted)" }}>{w.bankReference || w.rejectionReason || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Ledger Entries */}
      <section style={{ background: "var(--card)", border: "1px solid var(--rule)", borderRadius: 18, padding: "1.3rem" }}>
        <p className="s-label">Statement</p>
        <h2 style={{ fontSize: "1.15rem", fontWeight: 600, margin: ".3rem 0 .9rem" }}>Recent ledger activity</h2>
        {ledger.length === 0 ? (
          <p style={{ color: "var(--muted)" }}>Ledger entries appear here once delivered orders are settled by Finance.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: ".88rem" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--rule)", textAlign: "left", color: "var(--muted)" }}>
                  <th style={{ padding: ".5rem" }}>Date</th>
                  <th style={{ padding: ".5rem" }}>Bucket</th>
                  <th style={{ padding: ".5rem" }}>Description</th>
                  <th style={{ padding: ".5rem", textAlign: "right" }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {ledger.map((l) => (
                  <tr key={l.id} style={{ borderBottom: "1px solid var(--rule)" }}>
                    <td className="mono" style={{ padding: ".55rem .5rem" }}>{l.createdAt.slice(0, 10)}</td>
                    <td className="mono" style={{ padding: ".55rem .5rem" }}>{l.bucket}</td>
                    <td style={{ padding: ".55rem .5rem" }}>{l.note ?? l.kind}</td>
                    <td className="mono" style={{ padding: ".55rem .5rem", textAlign: "right", color: l.amountCents >= 0 ? "var(--good)" : "var(--bad)" }}>
                      {l.amountCents >= 0 ? "+" : ""}{fmt(l.amountCents)}
                    </td>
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
