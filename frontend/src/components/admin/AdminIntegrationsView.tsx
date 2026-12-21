"use client";

import { useActionState, useState } from "react";
import { createApiKeyAction, retryWebhookAction, revokeApiKeyAction, testWebhookAction, updateConnectionAction, type IntegrationActionState } from "@/server/integrations/actions";

type ConnectionRow = {
  id: string;
  name: string;
  partner: string;
  keyPrefix: string;
  scopes: string;
  webhookUrl: string | null;
  shopId: string | null;
  hasSecret: boolean;
  active: boolean;
  lastUsedAt: string | null;
  createdAt: string;
};

type Shop = { id: string; name: string };
type DeliveryRow = { id: string; name: string; event: string; attempts: number; error: string | null; createdAt: string; state: "delivered" | "waiting" | "failed" };

const field = { padding: ".6rem .8rem", borderRadius: 10, border: "1px solid var(--rule-strong)", background: "#fff", width: "100%", minWidth: 0 } as const;
const label = { display: "grid", gap: ".3rem", fontSize: ".85rem" } as const;
const card = { background: "var(--card)", border: "1px solid var(--rule)", borderRadius: 18, padding: "1.25rem", minWidth: 0 } as const;

function ShopSelect({ shops, value }: { shops: Shop[]; value?: string | null }) {
  return (
    <label style={label}>Reseller shop
      <select name="shopId" defaultValue={value ?? ""} style={field}>
        <option value="">No shop: products and stock only</option>
        {shops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
    </label>
  );
}

/** Secrets are shown once, right after they are made. */
function Once({ title, value }: { title: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div style={{ marginTop: ".7rem" }}>
      <p style={{ fontSize: ".85rem" }}>{title}</p>
      <div style={{ display: "flex", gap: ".6rem", alignItems: "center", flexWrap: "wrap", marginTop: ".35rem" }}>
        <code className="mono" style={{ background: "rgba(255,255,255,.1)", padding: ".6rem .8rem", borderRadius: 10, overflowWrap: "anywhere", flex: "1 1 260px" }}>{value}</code>
        <button type="button" className="s-btn s-btn--blue s-btn--sm" onClick={() => navigator.clipboard.writeText(value).then(() => setCopied(true), () => {})}>{copied ? "Copied" : "Copy"}</button>
      </div>
    </div>
  );
}
const secretBox = { background: "var(--ink)", color: "#fff", borderRadius: 16, padding: "1.2rem 1.35rem" } as const;

function EditConnection({ c, shops }: { c: ConnectionRow; shops: Shop[] }) {
  const [state, action, busy] = useActionState<IntegrationActionState, FormData>(updateConnectionAction, {});
  const [test, testAction, testing] = useActionState<IntegrationActionState, FormData>(testWebhookAction, {});
  return (
    <details style={{ marginTop: ".5rem" }}>
      <summary style={{ cursor: "pointer", fontSize: ".84rem", color: "var(--blue)" }}>Shop and webhook</summary>
      <div style={{ display: "grid", gap: ".7rem", marginTop: ".7rem", maxWidth: 460 }}>
        <form action={action} style={{ display: "grid", gap: ".7rem" }}>
          <input type="hidden" name="id" value={c.id} />
          <ShopSelect key={c.shopId} shops={shops} value={c.shopId} />
          <label style={label}>Webhook URL
            <input name="webhookUrl" type="url" key={c.webhookUrl} defaultValue={c.webhookUrl ?? ""} placeholder="https://…" style={field} />
          </label>
          {c.hasSecret && (
            <label style={{ display: "flex", gap: ".5rem", alignItems: "center", fontSize: ".84rem" }}>
              <input type="checkbox" name="newSecret" /> Make a new signing secret (the old one stops working)
            </label>
          )}
          <button type="submit" className="s-btn s-btn--blue s-btn--sm" style={{ justifySelf: "start" }} disabled={busy}>{busy ? "Saving…" : "Save"}</button>
          <div role="status" style={{ fontSize: ".84rem" }}>
            {state.error && <span style={{ color: "var(--bad)" }}>{state.error}</span>}
            {state.ok && <span style={{ color: "var(--good)" }}>Saved.</span>}
          </div>
        </form>
        {state.signingSecret && <div style={secretBox}><Once title="Signing secret for this webhook. Copy it now: it won't be shown again." value={state.signingSecret} /></div>}
        {c.webhookUrl && c.hasSecret && (
          <form action={testAction} style={{ display: "flex", gap: ".6rem", alignItems: "center", flexWrap: "wrap", fontSize: ".84rem" }}>
            <input type="hidden" name="id" value={c.id} />
            <button type="submit" className="s-btn s-btn--line s-btn--sm" disabled={testing}>{testing ? "Sending…" : "Send a test"}</button>
            <span role="status">
              {test.error && <span style={{ color: "var(--bad)" }}>{test.error}</span>}
              {test.ok && <span style={{ color: "var(--good)" }}>Received by the store.</span>}
            </span>
          </form>
        )}
      </div>
    </details>
  );
}

function RetryBtn({ id }: { id: string }) {
  const [state, action, busy] = useActionState<IntegrationActionState, FormData>(retryWebhookAction, {});
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <button type="submit" className="s-btn s-btn--line s-btn--sm" disabled={busy}>{busy ? "…" : "Send again"}</button>
      {state.error && <span style={{ color: "var(--bad)", fontSize: ".8rem" }}> {state.error}</span>}
    </form>
  );
}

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

export default function AdminIntegrationsView({ connections, apiBase, ordersBase, couriers, shops, deliveries }: {
  connections: ConnectionRow[]; apiBase: string; ordersBase: string; couriers: { code: string; name: string }[]; shops: Shop[]; deliveries: DeliveryRow[] | null;
}) {
  const [partner, setPartner] = useState("onlinexco");
  const [state, action, busy] = useActionState<IntegrationActionState, FormData>(createApiKeyAction, {});

  return (
    <div style={{ display: "grid", gap: "1.6rem" }}>
      <header>
        <p className="s-label">API-first · OnlineXco &amp; partner integrations</p>
        <h1 style={{ fontSize: "clamp(1.7rem, 3vw, 2.3rem)", fontWeight: 600, marginTop: ".3rem" }}>API keys &amp; webhooks</h1>
        <p style={{ color: "var(--muted)", marginTop: ".35rem" }}>
          Connect OnlineXco stores, other reseller stores and couriers. Stores read products and stock, send their orders here, and are told when something changes.
        </p>
      </header>

      {state.plainKey && (
        <div style={secretBox}>
          <p className="s-label" style={{ color: "#e7b963" }}>Copy now: these will not be shown again</p>
          <p style={{ marginTop: ".4rem", fontSize: ".9rem" }}>Connection: <b>{state.name}</b></p>
          <Once title="API key" value={state.plainKey} />
          {state.signingSecret && <Once title="Webhook signing secret" value={state.signingSecret} />}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(310px, 100%), 1fr))", gap: "1.2rem" }}>
        <section style={card}>
          <p className="s-label">New connection</p>
          <h2 style={{ fontSize: "1.1rem", fontWeight: 600, margin: ".25rem 0 .8rem" }}>Generate API key</h2>
          <form action={action} style={{ display: "grid", gap: ".75rem" }}>
            <input name="name" placeholder="e.g. OnlineXco Production Sync" required style={field} />
            <select name="partner" aria-label="Partner type" value={partner} onChange={(e) => setPartner(e.target.value)} style={field}>
              <option value="onlinexco">OnlineXco</option>
              <option value="courier">Courier partner</option>
              <option value="reseller">External reseller store</option>
            </select>
            {partner === "courier" && (couriers.length ? (
              <select name="courierCode" aria-label="Courier" required defaultValue="" style={field}>
                <option value="">Choose the courier…</option>
                {couriers.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
              </select>
            ) : <p style={{ color: "var(--muted)", fontSize: ".85rem" }}>Add the courier in Admin &gt; Couriers first. Each key works for one courier only.</p>)}
            {partner !== "courier" && (
              <>
                <ShopSelect shops={shops} />
                <p style={{ color: "var(--muted)", fontSize: ".82rem", marginTop: "-.35rem" }}>Orders the store sends belong to this shop, and so do the earnings. Make one key for each store.</p>
                <label style={label}>Webhook URL (optional)
                  <input name="webhookUrl" type="url" placeholder="https://…" style={field} />
                </label>
              </>
            )}
            {state.error && <p style={{ color: "var(--bad)", fontSize: ".85rem" }}>{state.error}</p>}
            <button type="submit" className="s-btn s-btn--blue s-btn--sm" disabled={busy}>
              {busy ? "Generating…" : "Generate API key"}
            </button>
          </form>
        </section>

        <section style={card}>
          <p className="s-label">For the store&apos;s developer</p>
          <h2 style={{ fontSize: "1.1rem", fontWeight: 600, margin: ".25rem 0 .8rem" }}>Live endpoints</h2>
          <ul className="mono" style={{ display: "grid", gap: ".45rem", fontSize: ".8rem", overflowWrap: "anywhere", color: "var(--text)" }}>
            <li>GET {apiBase}/api/v1/products <span style={{ color: "var(--muted)" }}>(X-API-Key to see company prices)</span></li>
            <li>GET {apiBase}/api/v1/inventory</li>
            <li>POST {ordersBase}/partner/v1/orders <span style={{ color: "var(--muted)" }}>(X-API-Key linked to a shop)</span></li>
            <li>GET {ordersBase}/partner/v1/orders/&#123;reference&#125; <span style={{ color: "var(--muted)" }}>(X-API-Key linked to a shop)</span></li>
            <li>GET {apiBase}/api/v1/orders <span style={{ color: "var(--muted)" }}>(X-API-Key)</span></li>
            <li>GET {apiBase}/api/v1/tracking/&#123;ref&#125;?phone=...</li>
            <li>GET {apiBase}/api/v1/finance/balances <span style={{ color: "var(--muted)" }}>(X-API-Key)</span></li>
            <li>POST {apiBase}/api/v1/webhooks/courier/&#123;code&#125; <span style={{ color: "var(--muted)" }}>(that courier&apos;s X-API-Key)</span></li>
          </ul>
          <p style={{ fontSize: ".85rem", color: "var(--muted)", marginTop: ".9rem" }}>
            Webhooks sent: <span className="mono">order.updated</span>, <span className="mono">stock.updated</span>, <span className="mono">price.updated</span>. The full guide for the store&apos;s developer is docs/PARTNER_API.md in the project.
          </p>
        </section>
      </div>

      <section style={card}>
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
                      {c.partner !== "courier" && (
                        <div style={{ fontSize: ".8rem", color: "var(--muted)", overflowWrap: "anywhere" }}>
                          {c.shopId ? `Shop: ${shops.find((s) => s.id === c.shopId)?.name ?? "unknown"}` : "No shop, so it can't send orders"}
                          {c.webhookUrl && <div className="mono">{c.webhookUrl}{!c.hasSecret && " (not sending yet: open Shop and webhook and save)"}</div>}
                        </div>
                      )}
                      {c.active && c.partner !== "courier" && <EditConnection c={c} shops={shops} />}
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

      <section style={card}>
        <p className="s-label">Webhooks</p>
        <h2 style={{ fontSize: "1.15rem", fontWeight: 600, margin: ".25rem 0 .9rem" }}>Latest updates sent to stores</h2>
        {deliveries === null ? <p style={{ color: "var(--bad)" }}>Webhooks need a database update: run npm run db:migrate.</p>
          : deliveries.length === 0 ? <p style={{ color: "var(--muted)" }}>Nothing sent yet. Changes are checked every minute.</p> : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: ".88rem" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--rule)", textAlign: "left", color: "var(--muted)" }}>
                  {["Store", "Update", "Time (UTC)", "Result", ""].map((h) => <th key={h} style={{ padding: ".5rem" }}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {deliveries.map((d) => (
                  <tr key={d.id} style={{ borderBottom: "1px solid var(--rule)" }}>
                    <td style={{ padding: ".6rem .5rem" }}>{d.name}</td>
                    <td className="mono" style={{ padding: ".6rem .5rem" }}>{d.event}</td>
                    <td className="mono" style={{ padding: ".6rem .5rem", whiteSpace: "nowrap" }}>{d.createdAt.slice(0, 16).replace("T", " ")}</td>
                    <td style={{ padding: ".6rem .5rem", color: d.state === "delivered" ? "var(--good)" : d.state === "failed" ? "var(--bad)" : "var(--muted)" }}>
                      {d.state === "delivered" ? "Received" : d.state === "failed" ? "Not received" : d.attempts ? "Will try again" : "Waiting"}
                      {d.error && d.state !== "delivered" && <div style={{ fontSize: ".8rem", color: "var(--muted)" }}>{d.error}</div>}
                    </td>
                    <td style={{ padding: ".6rem .5rem" }}>{d.state === "failed" && <RetryBtn id={d.id} />}</td>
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
