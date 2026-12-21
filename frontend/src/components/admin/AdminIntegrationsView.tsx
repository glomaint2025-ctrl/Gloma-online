"use client";

import { useActionState, useState } from "react";
import { createApiKeyAction, revokeApiKeyAction, type IntegrationActionState } from "@/server/integrations/actions";

type ConnectionRow = {
  id: string;
  name: string;
  partner: string;
  keyPrefix: string;
  scopes: string;
  webhookUrl: string | null;
  active: boolean;
  lastUsedAt: string | null;
  createdAt: string;
};

function RevokeBtn({ id }: { id: string }) {
  const [state, action, busy] = useActionState<IntegrationActionState, FormData>(revokeApiKeyAction, {});
  return (
    <form action={action} style={{ display: "inline-flex", gap: ".4rem", alignItems: "center" }}>
      <input type="hidden" name="id" value={id} />
      <button type="submit" className="s-btn s-btn--line s-btn--sm" disabled={busy}>
        {busy ? "Revoking…" : "Revoke"}
      </button>
      {state.error && <span style={{ color: "var(--bad)", fontSize: ".8rem" }}>{state.error}</span>}
    </form>
  );
}

export default function AdminIntegrationsView({ connections, apiBase, couriers }: { connections: ConnectionRow[]; apiBase: string; couriers: { code: string; name: string }[] }) {
  const [partner, setPartner] = useState("onlinexco");
  const [state, action, busy] = useActionState<IntegrationActionState, FormData>(createApiKeyAction, {});

  return (
    <div style={{ display: "grid", gap: "1.6rem" }}>
      <header>
        <p className="s-label">API-first · OnlineXco &amp; partner integrations</p>
        <h1 style={{ fontSize: "clamp(1.7rem, 3vw, 2.3rem)", fontWeight: 600, marginTop: ".3rem" }}>API keys &amp; webhooks</h1>
        <p style={{ color: "var(--muted)", marginTop: ".35rem" }}>
          Connect OnlineXco stores, external resellers, and courier webhooks using Spring Boot REST APIs at <span className="mono">{apiBase}/api/v1</span>.
        </p>
      </header>

      {state.plainKey && (
        <div style={{ background: "var(--ink)", color: "#fff", borderRadius: 16, padding: "1.2rem 1.35rem" }}>
          <p className="s-label" style={{ color: "#e7b963" }}>Copy your new API key now — it will not be shown again</p>
          <p style={{ marginTop: ".4rem", fontSize: ".9rem" }}>Connection: <b>{state.name}</b></p>
          <pre className="mono" style={{ background: "rgba(255,255,255,.1)", padding: ".7rem .9rem", borderRadius: 10, marginTop: ".6rem", overflowX: "auto" }}>
            {state.plainKey}
          </pre>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))", gap: "1.2rem" }}>
        <section style={{ background: "var(--card)", border: "1px solid var(--rule)", borderRadius: 18, padding: "1.25rem" }}>
          <p className="s-label">New connection</p>
          <h2 style={{ fontSize: "1.1rem", fontWeight: 600, margin: ".25rem 0 .8rem" }}>Generate API key</h2>
          <form action={action} style={{ display: "grid", gap: ".75rem" }}>
            <input name="name" placeholder="e.g. OnlineXco Production Sync" required style={{ padding: ".6rem .8rem", borderRadius: 10, border: "1px solid var(--rule-strong)", background: "#fff" }} />
            <select name="partner" aria-label="Partner type" value={partner} onChange={(e) => setPartner(e.target.value)} style={{ padding: ".6rem .8rem", borderRadius: 10, border: "1px solid var(--rule-strong)", background: "#fff" }}>
              <option value="onlinexco">OnlineXco</option>
              <option value="courier">Courier partner</option>
              <option value="reseller">External reseller store</option>
            </select>
            {partner === "courier" && (couriers.length ? (
              <select name="courierCode" aria-label="Courier" required defaultValue="" style={{ padding: ".6rem .8rem", borderRadius: 10, border: "1px solid var(--rule-strong)", background: "#fff" }}>
                <option value="">Choose the courier…</option>
                {couriers.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
              </select>
            ) : <p style={{ color: "var(--muted)", fontSize: ".85rem" }}>Add the courier in Admin &gt; Couriers first. Each key works for one courier only.</p>)}
            <input name="webhookUrl" placeholder="Webhook URL (optional, https://...)" style={{ padding: ".6rem .8rem", borderRadius: 10, border: "1px solid var(--rule-strong)", background: "#fff" }} />
            {state.error && <p style={{ color: "var(--bad)", fontSize: ".85rem" }}>{state.error}</p>}
            <button type="submit" className="s-btn s-btn--blue s-btn--sm" disabled={busy}>
              {busy ? "Generating…" : "Generate API key"}
            </button>
          </form>
        </section>

        <section style={{ background: "var(--card)", border: "1px solid var(--rule)", borderRadius: 18, padding: "1.25rem" }}>
          <p className="s-label">Spring Boot REST API reference</p>
          <h2 style={{ fontSize: "1.1rem", fontWeight: 600, margin: ".25rem 0 .8rem" }}>Live endpoints</h2>
          <ul className="mono" style={{ display: "grid", gap: ".45rem", fontSize: ".8rem", color: "var(--text)" }}>
            <li>GET {apiBase}/api/v1/products <span style={{ color: "var(--muted)" }}>(X-API-Key to see company prices)</span></li>
            <li>GET {apiBase}/api/v1/inventory</li>
            <li>GET {apiBase}/api/v1/orders <span style={{ color: "var(--muted)" }}>(X-API-Key)</span></li>
            <li>GET {apiBase}/api/v1/tracking/&#123;ref&#125;?phone=...</li>
            <li>GET {apiBase}/api/v1/finance/balances <span style={{ color: "var(--muted)" }}>(X-API-Key)</span></li>
            <li>POST {apiBase}/api/v1/webhooks/courier/&#123;code&#125; <span style={{ color: "var(--muted)" }}>(that courier&apos;s X-API-Key)</span></li>
          </ul>
        </section>
      </div>

      <section style={{ background: "var(--card)", border: "1px solid var(--rule)", borderRadius: 18, padding: "1.25rem" }}>
        <p className="s-label">Connections</p>
        <h2 style={{ fontSize: "1.15rem", fontWeight: 600, margin: ".25rem 0 .9rem" }}>Issued API keys ({connections.length})</h2>
        {connections.length === 0 ? (
          <p style={{ color: "var(--muted)" }}>No API keys generated yet.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: ".88rem" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--rule)", textAlign: "left", color: "var(--muted)" }}>
                  <th style={{ padding: ".5rem" }}>Name / Partner</th>
                  <th style={{ padding: ".5rem" }}>Key prefix</th>
                  <th style={{ padding: ".5rem" }}>Status</th>
                  <th style={{ padding: ".5rem" }}>Last used</th>
                  <th style={{ padding: ".5rem" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {connections.map((c) => (
                  <tr key={c.id} style={{ borderBottom: "1px solid var(--rule)" }}>
                    <td style={{ padding: ".6rem .5rem" }}>
                      <b>{c.name}</b> <span className="mono" style={{ fontSize: ".78rem", color: "var(--muted)" }}>({c.partner})</span>
                      {c.webhookUrl && <div className="mono" style={{ fontSize: ".75rem", color: "var(--muted)" }}>{c.webhookUrl}</div>}
                    </td>
                    <td className="mono" style={{ padding: ".6rem .5rem" }}>{c.keyPrefix}…</td>
                    <td className="mono" style={{ padding: ".6rem .5rem", color: c.active ? "var(--good)" : "var(--bad)" }}>{c.active ? "active" : "revoked"}</td>
                    <td className="mono" style={{ padding: ".6rem .5rem", color: "var(--muted)" }}>{c.lastUsedAt ? c.lastUsedAt.slice(0, 10) : "Never"}</td>
                    <td style={{ padding: ".6rem .5rem" }}>{c.active ? <RevokeBtn id={c.id} /> : "—"}</td>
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
