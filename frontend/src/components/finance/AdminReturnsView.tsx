"use client";

import { useActionState } from "react";
import {
  createDisputeAction, inspectReturnAction, openReturnAction, receiveReturnAction, resolveDisputeAction,
  type ReturnActionState,
} from "@/server/returns/actions";

const fmt = (cents: number) =>
  `Rs. ${(cents / 100).toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

type WarehouseOption = { id: string; name: string; code: string };

type ReturnRow = {
  id: string;
  orderReference: string;
  customerName: string;
  reason: string;
  status: string;
  inspectionOutcome: string | null;
  inspectionNotes: string | null;
  restockedQty: number;
  damagedQty: number;
  returnDeliveryChargeCents: number;
  refundCents: number;
  createdAt: string;
};

type DisputeRow = {
  id: string;
  orderReference: string | null;
  subject: string;
  description: string;
  status: string;
  holdCents: number;
  organizationId: string | null;
  resolution: string | null;
  createdAt: string;
  raisedByName: string;
};

function ReturnRowActions({ row, warehouses }: { row: ReturnRow; warehouses: WarehouseOption[] }) {
  const [recState, recAction, recBusy] = useActionState<ReturnActionState, FormData>(receiveReturnAction, {});
  const [insState, insAction, insBusy] = useActionState<ReturnActionState, FormData>(inspectReturnAction, {});

  if (row.status === "returning") {
    return (
      <form action={recAction} style={{ display: "flex", gap: ".4rem", flexWrap: "wrap", alignItems: "center" }}>
        <input type="hidden" name="returnCaseId" value={row.id} />
        <select
          name="warehouseId"
          required
          style={{ padding: ".4rem .6rem", borderRadius: 8, border: "1px solid var(--rule-strong)", background: "#fff", fontSize: ".82rem" }}
        >
          <option value="">Select warehouse…</option>
          {warehouses.map((w) => (
            <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
          ))}
        </select>
        <button type="submit" className="s-btn s-btn--ink s-btn--sm" disabled={recBusy}>
          {recBusy ? "Saving…" : "Mark received"}
        </button>
        {recState.error && <span style={{ color: "var(--bad)", fontSize: ".8rem" }}>{recState.error}</span>}
      </form>
    );
  }

  if (row.status === "received_at_warehouse") {
    return (
      <form action={insAction} style={{ display: "grid", gap: ".4rem", maxWidth: 280 }}>
        <input type="hidden" name="returnCaseId" value={row.id} />
        <div style={{ display: "flex", gap: ".4rem" }}>
          <select name="outcome" style={{ padding: ".38rem .55rem", borderRadius: 8, border: "1px solid var(--rule-strong)", background: "#fff", fontSize: ".82rem" }}>
            <option value="good">Good — restock inventory</option>
            <option value="damaged">Damaged — do not restock</option>
          </select>
          <input
            name="refundLkr"
            type="number"
            min={0}
            step="0.01"
            placeholder="Refund LKR"
            style={{ width: 100, padding: ".38rem .55rem", borderRadius: 8, border: "1px solid var(--rule-strong)", background: "#fff", fontSize: ".82rem" }}
          />
        </div>
        <div style={{ display: "flex", gap: ".4rem" }}>
          <input
            name="notes"
            placeholder="Inspection notes"
            style={{ flex: 1, padding: ".38rem .55rem", borderRadius: 8, border: "1px solid var(--rule-strong)", background: "#fff", fontSize: ".82rem" }}
          />
          <button type="submit" className="s-btn s-btn--blue s-btn--sm" disabled={insBusy}>
            {insBusy ? "Saving…" : "Complete inspection"}
          </button>
        </div>
        {insState.error && <span style={{ color: "var(--bad)", fontSize: ".8rem" }}>{insState.error}</span>}
      </form>
    );
  }

  return (
    <span style={{ fontSize: ".84rem", color: row.inspectionOutcome === "good" ? "var(--good)" : "var(--bad)" }}>
      {row.inspectionOutcome === "good" ? `Restocked (${row.restockedQty})` : `Damaged (${row.damagedQty})`}
      {row.refundCents > 0 ? ` · Refunded ${fmt(row.refundCents)}` : ""}
      {row.inspectionNotes ? ` · ${row.inspectionNotes}` : ""}
    </span>
  );
}

function ResolveDisputeForm({ disputeId, holdCents }: { disputeId: string; holdCents: number }) {
  const [state, action, busy] = useActionState<ReturnActionState, FormData>(resolveDisputeAction, {});
  return (
    <form action={action} style={{ display: "flex", gap: ".4rem", flexWrap: "wrap", alignItems: "center" }}>
      <input type="hidden" name="disputeId" value={disputeId} />
      <input
        name="resolution"
        placeholder="Resolution note"
        required
        style={{ padding: ".4rem .6rem", borderRadius: 8, border: "1px solid var(--rule-strong)", background: "#fff", fontSize: ".82rem", width: 180 }}
      />
      {holdCents > 0 && (
        <select name="outcome" aria-label="What happens to the held money" style={{ padding: ".4rem .6rem", borderRadius: 8, border: "1px solid var(--rule-strong)", background: "#fff", fontSize: ".82rem" }}>
          <option value="release">Release the held money</option>
          <option value="deduct">Deduct the held money</option>
        </select>
      )}
      <button type="submit" className="s-btn s-btn--blue s-btn--sm" disabled={busy}>
        {busy ? "Saving…" : "Resolve"}
      </button>
      {state.error && <span style={{ color: "var(--bad)", fontSize: ".8rem" }}>{state.error}</span>}
    </form>
  );
}

export default function AdminReturnsView({
  returns,
  disputes,
  warehouses,
}: {
  returns: ReturnRow[];
  disputes: DisputeRow[];
  warehouses: WarehouseOption[];
}) {
  const [openState, openAction, openBusy] = useActionState<ReturnActionState, FormData>(openReturnAction, {});
  const [dispState, dispAction, dispBusy] = useActionState<ReturnActionState, FormData>(createDisputeAction, {});

  return (
    <div style={{ display: "grid", gap: "1.6rem" }}>
      <header>
        <p className="s-label">Operations · Returns &amp; disputes</p>
        <h1 style={{ fontSize: "clamp(1.7rem, 3vw, 2.3rem)", fontWeight: 600, marginTop: ".3rem" }}>Returns inspection &amp; disputes</h1>
        <p style={{ color: "var(--muted)", marginTop: ".35rem" }}>
          Returned parcels are only added back to sellable inventory after warehouse receipt and inspection passes.
        </p>
      </header>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(310px, 100%), 1fr))", gap: "1.2rem" }}>
        {/* Open Return Case */}
        <section style={{ background: "var(--card)", border: "1px solid var(--rule)", borderRadius: 18, padding: "1.25rem" }}>
          <p className="s-label">Log return</p>
          <h2 style={{ fontSize: "1.1rem", fontWeight: 600, margin: ".25rem 0 .8rem" }}>Open a return case</h2>
          <form action={openAction} style={{ display: "grid", gap: ".7rem" }}>
            <input name="orderReference" placeholder="Order reference (e.g. ST-7K4M9Q2X)" required style={{ padding: ".6rem .8rem", borderRadius: 10, border: "1px solid var(--rule-strong)", background: "#fff" }} />
            <select name="reason" style={{ padding: ".6rem .8rem", borderRadius: 10, border: "1px solid var(--rule-strong)", background: "#fff" }}>
              <option value="delivery_failed">Delivery failed</option>
              <option value="customer_refused">Customer refused</option>
              <option value="damaged">Damaged in transit</option>
              <option value="wrong_item">Wrong item</option>
              <option value="other">Other</option>
            </select>
            <input name="returnChargeLkr" type="number" min={0} step="0.01" defaultValue="0" placeholder="Return delivery charge (LKR)" style={{ padding: ".6rem .8rem", borderRadius: 10, border: "1px solid var(--rule-strong)", background: "#fff" }} />
            {openState.error && <p style={{ color: "var(--bad)", fontSize: ".85rem" }}>{openState.error}</p>}
            {openState.ok && <p style={{ color: "var(--good)", fontSize: ".85rem" }}>Return case opened.</p>}
            <button type="submit" className="s-btn s-btn--ink s-btn--sm" disabled={openBusy}>
              {openBusy ? "Opening…" : "Open return"}
            </button>
          </form>
        </section>

        {/* Open Dispute */}
        <section style={{ background: "var(--card)", border: "1px solid var(--rule)", borderRadius: 18, padding: "1.25rem" }}>
          <p className="s-label">Dispute desk</p>
          <h2 style={{ fontSize: "1.1rem", fontWeight: 600, margin: ".25rem 0 .8rem" }}>Log a dispute</h2>
          <form action={dispAction} style={{ display: "grid", gap: ".7rem" }}>
            <input name="orderReference" placeholder="Order reference (optional)" style={{ padding: ".6rem .8rem", borderRadius: 10, border: "1px solid var(--rule-strong)", background: "#fff" }} />
            <input name="subject" placeholder="Dispute subject" required style={{ padding: ".6rem .8rem", borderRadius: 10, border: "1px solid var(--rule-strong)", background: "#fff" }} />
            <textarea name="description" rows={2} placeholder="Details of the issue" required style={{ padding: ".6rem .8rem", borderRadius: 10, border: "1px solid var(--rule-strong)", background: "#fff", font: "inherit" }} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: ".7rem" }}>
              <label style={{ display: "grid", gap: ".3rem", fontSize: ".84rem" }}>Hold amount (Rs, optional)
                <input name="holdLkr" type="number" min={0} step="0.01" defaultValue="0" style={{ padding: ".6rem .8rem", borderRadius: 10, border: "1px solid var(--rule-strong)", background: "#fff" }} /></label>
              <label style={{ display: "grid", gap: ".3rem", fontSize: ".84rem" }}>Hold from
                <select name="holdFrom" style={{ padding: ".6rem .8rem", borderRadius: 10, border: "1px solid var(--rule-strong)", background: "#fff" }}><option value="shop">Reseller</option><option value="supplier">Supplier</option></select></label>
            </div>
            <p style={{ fontSize: ".82rem", color: "var(--muted)" }}>Held money can&apos;t be withdrawn until the dispute is resolved. It needs an order reference.</p>
            {dispState.error && <p style={{ color: "var(--bad)", fontSize: ".85rem" }}>{dispState.error}</p>}
            {dispState.ok && <p style={{ color: "var(--good)", fontSize: ".85rem" }}>Dispute logged.</p>}
            <button type="submit" className="s-btn s-btn--blue s-btn--sm" disabled={dispBusy}>
              {dispBusy ? "Logging…" : "Create dispute"}
            </button>
          </form>
        </section>
      </div>

      {/* Returns Queue */}
      <section style={{ background: "var(--card)", border: "1px solid var(--rule)", borderRadius: 18, padding: "1.25rem" }}>
        <p className="s-label">Returns pipeline</p>
        <h2 style={{ fontSize: "1.15rem", fontWeight: 600, margin: ".25rem 0 .9rem" }}>Return cases ({returns.length})</h2>
        {returns.length === 0 ? (
          <p style={{ color: "var(--muted)" }}>No return cases recorded.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: ".88rem" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--rule)", textAlign: "left", color: "var(--muted)" }}>
                  <th style={{ padding: ".5rem" }}>Order</th>
                  <th style={{ padding: ".5rem" }}>Reason</th>
                  <th style={{ padding: ".5rem" }}>Status</th>
                  <th style={{ padding: ".5rem" }}>Return fee</th>
                  <th style={{ padding: ".5rem" }}>Warehouse receipt &amp; inspection</th>
                </tr>
              </thead>
              <tbody>
                {returns.map((r) => (
                  <tr key={r.id} style={{ borderBottom: "1px solid var(--rule)", verticalAlign: "top" }}>
                    <td className="mono" style={{ padding: ".6rem .5rem", fontWeight: 600 }}>{r.orderReference}<br /><span style={{ fontWeight: 400, color: "var(--muted)", fontSize: ".8rem" }}>{r.customerName}</span></td>
                    <td style={{ padding: ".6rem .5rem" }}>{r.reason.replace(/_/g, " ")}</td>
                    <td className="mono" style={{ padding: ".6rem .5rem", fontSize: ".82rem" }}>{r.status}</td>
                    <td className="mono" style={{ padding: ".6rem .5rem" }}>{fmt(r.returnDeliveryChargeCents)}</td>
                    <td style={{ padding: ".6rem .5rem" }}><ReturnRowActions row={r} warehouses={warehouses} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Disputes Queue */}
      <section style={{ background: "var(--card)", border: "1px solid var(--rule)", borderRadius: 18, padding: "1.25rem" }}>
        <p className="s-label">Disputes</p>
        <h2 style={{ fontSize: "1.15rem", fontWeight: 600, margin: ".25rem 0 .9rem" }}>Dispute cases ({disputes.length})</h2>
        {disputes.length === 0 ? (
          <p style={{ color: "var(--muted)" }}>No disputes logged.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: ".88rem" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--rule)", textAlign: "left", color: "var(--muted)" }}>
                  <th style={{ padding: ".5rem" }}>Subject / Order</th>
                  <th style={{ padding: ".5rem" }}>Status</th>
                  <th style={{ padding: ".5rem" }}>Hold</th>
                  <th style={{ padding: ".5rem" }}>Resolution</th>
                </tr>
              </thead>
              <tbody>
                {disputes.map((d) => (
                  <tr key={d.id} style={{ borderBottom: "1px solid var(--rule)", verticalAlign: "top" }}>
                    <td style={{ padding: ".6rem .5rem" }}>
                      <b>{d.subject}</b> {d.orderReference && <span className="mono" style={{ fontSize: ".8rem", color: "var(--muted)" }}>({d.orderReference})</span>}
                      <div style={{ fontSize: ".82rem", color: "var(--muted)" }}>{d.description}</div>
                    </td>
                    <td className="mono" style={{ padding: ".6rem .5rem", fontSize: ".82rem" }}>{d.status}</td>
                    <td className="mono" style={{ padding: ".6rem .5rem" }}>{fmt(d.holdCents)}{d.holdCents > 0 && <div style={{ fontSize: ".78rem", color: "var(--muted)" }}>from the {d.organizationId ? "supplier" : "reseller"}</div>}</td>
                    <td style={{ padding: ".6rem .5rem" }}>
                      {d.status === "resolved" || d.status === "closed"
                        ? <span style={{ color: "var(--good)", fontSize: ".85rem" }}>{d.resolution}</span>
                        : <ResolveDisputeForm disputeId={d.id} holdCents={d.holdCents} />}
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
