"use client";

import { useActionState, useState } from "react";
import { generateCopyAction, type AiCopyState } from "@/server/ai/actions";

type ProductOption = {
  productId: string;
  name: string;
  slug: string;
  description: string;
  warranty: string | null;
  companyCents: number;
  retailCents: number;
  availableStock: number;
};

const fmt = (cents: number) =>
  `Rs. ${(cents / 100).toLocaleString("en-LK", { maximumFractionDigits: 0 })}`;

export default function AiStudioView({ products }: { products: ProductOption[] }) {
  const [selectedId, setSelectedId] = useState(products[0]?.productId ?? "");
  const selected = products.find((p) => p.productId === selectedId);
  const [state, action, busy] = useActionState<AiCopyState, FormData>(generateCopyAction, {});
  const [copied, setCopied] = useState(false);

  const copyOut = async () => {
    if (!state.text) return;
    await navigator.clipboard.writeText(state.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div style={{ display: "grid", gap: "1.6rem" }}>
      <header>
        <p className="s-label">AI Marketing Studio</p>
        <h1 style={{ fontSize: "clamp(1.7rem, 3vw, 2.3rem)", fontWeight: 600, marginTop: ".3rem" }}>AI ads, descriptions &amp; trending products</h1>
        <p style={{ color: "var(--muted)", marginTop: ".3rem" }}>
          Generate ready-to-post Facebook Ads, TikTok scripts, WhatsApp sales messages, and product descriptions with your shop link included.
        </p>
      </header>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "1.2rem" }}>
        <section style={{ background: "var(--card)", border: "1px solid var(--rule)", borderRadius: 18, padding: "1.3rem" }}>
          <p className="s-label">Generator</p>
          <h2 style={{ fontSize: "1.15rem", fontWeight: 600, margin: ".25rem 0 .85rem" }}>Create marketing copy</h2>
          <form action={action} style={{ display: "grid", gap: ".75rem" }}>
            {products.length > 0 && (
              <label style={{ display: "grid", gap: ".25rem", fontSize: ".88rem" }}>
                <span>Pick a catalogue product (optional)</span>
                <select
                  value={selectedId}
                  onChange={(e) => setSelectedId(e.target.value)}
                  style={{ padding: ".6rem .8rem", borderRadius: 10, border: "1px solid var(--rule-strong)", background: "#fff" }}
                >
                  <option value="">Custom product…</option>
                  {products.map((p) => (
                    <option key={p.productId} value={p.productId}>
                      {p.name} ({p.availableStock} in stock)
                    </option>
                  ))}
                </select>
              </label>
            )}
            <input type="hidden" name="slug" value={selected?.slug ?? ""} />
            <input type="hidden" name="warranty" value={selected?.warranty ?? ""} />
            <label style={{ display: "grid", gap: ".25rem", fontSize: ".88rem" }}>
              <span>Product name</span>
              <input
                key={`name-${selected?.productId ?? "custom"}`}
                name="productName"
                defaultValue={selected?.name ?? ""}
                placeholder="e.g. Foldable 4K Camera Drone"
                required
                style={{ padding: ".6rem .8rem", borderRadius: 10, border: "1px solid var(--rule-strong)", background: "#fff" }}
              />
            </label>
            <label style={{ display: "grid", gap: ".25rem", fontSize: ".88rem" }}>
              <span>Your selling price (LKR)</span>
              <input
                key={`price-${selected?.productId ?? "custom"}`}
                name="priceLkr"
                type="number"
                min={1}
                defaultValue={selected?.retailCents ? Math.round(selected.retailCents / 100) : 2500}
                required
                style={{ padding: ".6rem .8rem", borderRadius: 10, border: "1px solid var(--rule-strong)", background: "#fff" }}
              />
            </label>
            <label style={{ display: "grid", gap: ".25rem", fontSize: ".88rem" }}>
              <span>Key product details</span>
              <textarea
                key={`desc-${selected?.productId ?? "custom"}`}
                name="description"
                rows={3}
                defaultValue={selected?.description ?? ""}
                placeholder="Features, sizes, warranty, benefits…"
                style={{ padding: ".6rem .8rem", borderRadius: 10, border: "1px solid var(--rule-strong)", background: "#fff", font: "inherit" }}
              />
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: ".6rem" }}>
              <label style={{ display: "grid", gap: ".25rem", fontSize: ".88rem" }}>
                <span>Format</span>
                <select name="channel" style={{ padding: ".6rem .8rem", borderRadius: 10, border: "1px solid var(--rule-strong)", background: "#fff" }}>
                  <option value="facebook">Facebook Ad</option>
                  <option value="whatsapp">WhatsApp Sales Message</option>
                  <option value="tiktok">TikTok Video Script</option>
                  <option value="description">Product Description</option>
                </select>
              </label>
              <label style={{ display: "grid", gap: ".25rem", fontSize: ".88rem" }}>
                <span>Language</span>
                <select name="tone" style={{ padding: ".6rem .8rem", borderRadius: 10, border: "1px solid var(--rule-strong)", background: "#fff" }}>
                  <option value="english">English</option>
                  <option value="sinhala">Sinhala (සිංහල)</option>
                  <option value="singlish">Singlish</option>
                </select>
              </label>
            </div>
            {state.error && <p style={{ color: "var(--bad)", fontSize: ".85rem" }}>{state.error}</p>}
            <button type="submit" className="s-btn s-btn--blue" disabled={busy}>
              {busy ? "Generating…" : "Generate AI copy"}
            </button>
          </form>
        </section>

        <section style={{ background: "var(--card)", border: "1px solid var(--rule)", borderRadius: 18, padding: "1.3rem", display: "grid", alignContent: "start", gap: ".8rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <p className="s-label">Output {state.engine ? `· ${state.engine}` : ""}</p>
              <h2 style={{ fontSize: "1.15rem", fontWeight: 600, marginTop: ".2rem" }}>Generated copy</h2>
            </div>
            {state.text && (
              <button type="button" onClick={copyOut} className="s-btn s-btn--ink s-btn--sm">
                {copied ? "Copied!" : "Copy text"}
              </button>
            )}
          </div>
          {state.text ? (
            <pre style={{ whiteSpace: "pre-wrap", fontFamily: "inherit", fontSize: ".92rem", background: "var(--paper)", padding: "1rem", borderRadius: 12, border: "1px solid var(--rule)" }}>
              {state.text}
            </pre>
          ) : (
            <p style={{ color: "var(--muted)" }}>Choose a product and format on the left, then click Generate AI copy.</p>
          )}
        </section>
      </div>

      {/* Trending Products */}
      <section style={{ background: "var(--card)", border: "1px solid var(--rule)", borderRadius: 18, padding: "1.3rem" }}>
        <p className="s-label">AI recommendations</p>
        <h2 style={{ fontSize: "1.15rem", fontWeight: 600, margin: ".25rem 0 .9rem" }}>Trending &amp; high-stock products to promote</h2>
        {products.length === 0 ? (
          <p style={{ color: "var(--muted)" }}>Approved products will appear here once suppliers add stock.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: ".88rem" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--rule)", textAlign: "left", color: "var(--muted)" }}>
                  <th style={{ padding: ".5rem" }}>Product</th>
                  <th style={{ padding: ".5rem" }}>Company price</th>
                  <th style={{ padding: ".5rem" }}>Suggested retail</th>
                  <th style={{ padding: ".5rem" }}>Est. margin</th>
                  <th style={{ padding: ".5rem" }}>Available stock</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.productId} style={{ borderBottom: "1px solid var(--rule)" }}>
                    <td style={{ padding: ".6rem .5rem", fontWeight: 600 }}>{p.name}</td>
                    <td className="mono" style={{ padding: ".6rem .5rem" }}>{p.companyCents ? fmt(p.companyCents) : "—"}</td>
                    <td className="mono" style={{ padding: ".6rem .5rem" }}>{p.retailCents ? fmt(p.retailCents) : "—"}</td>
                    <td className="mono" style={{ padding: ".6rem .5rem", color: "var(--good)" }}>
                      {p.retailCents && p.companyCents ? fmt(Math.max(0, p.retailCents - p.companyCents)) : "—"}
                    </td>
                    <td className="mono" style={{ padding: ".6rem .5rem" }}>{p.availableStock}</td>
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
