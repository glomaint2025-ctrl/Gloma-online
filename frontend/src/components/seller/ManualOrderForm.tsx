"use client";

import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icons";
import { DISTRICTS } from "@/store/districts";
import { manualOrderAction } from "@/server/orders/actions";
import { CHANNEL_LABEL, MANUAL_CHANNELS } from "@/server/orders/machine";

export type ManualOption = { variantId: string; label: string; sku: string; priceCents: number; smartCents: number; lowestCents: number; stock: number; organizationId: string };
type Line = { variantId: string; qty: string; price: string };

const rs = (cents: number) => `${cents < 0 ? "−" : ""}Rs ${(Math.abs(cents) / 100).toLocaleString("en-US", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
const toCents = (v: string) => { const m = /^\s*(\d{1,9})(?:\.(\d{1,2}))?\s*$/.exec(v.replace(/,/g, "")); return m ? Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0")) : null; };
const newKey = () => (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9-]/g, "");

/** A seller's own order (WhatsApp, Facebook, phone…). Figures here are a live guide; the server works them out again. */
type Pay = "cod" | "balance" | "bank_transfer";
export type BankInfo = { bank: string; branch: string; name: string; number: string };

export default function ManualOrderForm({ shopId, options, delivery, balanceCents = 0, bank = null }: {
  shopId: string; options: ManualOption[]; delivery: { costCents: number; chargeCents: number } | null; balanceCents?: number; bank?: BankInfo | null;
}) {
  const [pay, setPay] = useState<Pay>("cod");
  const [slip, setSlip] = useState<File | null>(null);
  const [copied, setCopied] = useState(false);
  const router = useRouter();
  const [state, run, pending] = useActionState(manualOrderAction, {});
  const [key] = useState(newKey);
  const first = options.find((o) => o.stock > 0) ?? options[0];
  const [lines, setLines] = useState<Line[]>(first ? [{ variantId: first.variantId, qty: "1", price: String(first.priceCents / 100) }] : []);
  const f = state.fields ?? {};
  useEffect(() => { if (state.done && "next" in state && state.next) router.push(state.next as string); }, [state, router]);

  const rows = lines.map((l) => {
    const o = options.find((x) => x.variantId === l.variantId);
    const qty = Math.max(0, Math.floor(Number(l.qty) || 0));
    const price = toCents(l.price);
    return { l, o, qty, price, low: !!o && price !== null && price < o.lowestCents, short: !!o && qty > o.stock };
  });
  const sales = rows.reduce((s, r) => s + (r.price ?? 0) * r.qty, 0);
  const smart = rows.reduce((s, r) => s + (r.o?.smartCents ?? 0) * r.qty, 0);
  const parcels = new Set(rows.map((r) => r.o?.organizationId).filter(Boolean)).size;
  const deliveryCost = (delivery?.costCents ?? 0) * parcels;
  const charge = delivery?.chargeCents ?? 0;
  const total = sales + charge;
  const short = pay === "balance" && balanceCents < total;
  const atCost = () => setLines((ls) => ls.map((l) => { const o = options.find((x) => x.variantId === l.variantId); return o ? { ...l, price: String(o.lowestCents / 100) } : l; }));
  const set = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("lines", JSON.stringify(lines.map((l) => ({ variantId: l.variantId, qty: Number(l.qty), price: l.price }))));
    fd.set("idempotencyKey", key);
    fd.set("shopId", shopId);
    fd.set("paymentMethod", pay);
    if (pay !== "bank_transfer") { fd.delete("slip"); fd.delete("paymentReference"); }
    startTransition(() => run(fd));
  };

  const input = (name: string, label: React.ReactNode, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="s-field">
      <label htmlFor={`mo-${name}`}>{label}</label>
      <input id={`mo-${name}`} name={name} aria-invalid={!!f[name]} {...props} />
      {f[name] && <span className="s-field__err" role="alert">{f[name]}</span>}
    </div>
  );
  const opt = <span style={{ fontWeight: 400, color: "var(--muted)" }}>(optional)</span>;

  if (!options.length) return <div className="d-card"><div className="s-empty"><h2>No products to sell yet</h2><p>Add products to your shop first, in Products: Discover.</p></div></div>;

  return (
    <form className="o-grid" onSubmit={submit} noValidate aria-busy={pending}>
      <div style={{ display: "grid", gap: "1.2rem" }}>
        <section className="o-card" aria-labelledby="mo-p">
          <h2 id="mo-p">Products</h2>
          {rows.map(({ l, o, low, short }, i) => (
            <div key={i} className="o-mline">
              <div className="s-field">
                <label htmlFor={`mo-v-${i}`}>Product</label>
                <select id={`mo-v-${i}`} value={l.variantId} onChange={(e) => { const n = options.find((x) => x.variantId === e.target.value)!; set(i, { variantId: n.variantId, price: String(n.priceCents / 100) }); }}>
                  {options.map((x) => <option key={x.variantId} value={x.variantId} disabled={x.stock <= 0}>{x.label}{x.stock <= 0 ? " (sold out)" : ` (${x.stock} in stock)`}</option>)}
                </select>
              </div>
              <div className="s-field">
                <label htmlFor={`mo-q-${i}`}>Qty</label>
                <input id={`mo-q-${i}`} inputMode="numeric" value={l.qty} onChange={(e) => set(i, { qty: e.target.value.replace(/\D/g, "").slice(0, 2) })} aria-invalid={short} />
              </div>
              <div className="s-field">
                <label htmlFor={`mo-pr-${i}`}>Selling price (Rs)</label>
                <input id={`mo-pr-${i}`} inputMode="decimal" value={l.price} onChange={(e) => set(i, { price: e.target.value })} aria-invalid={low} />
              </div>
              <div style={{ paddingBottom: ".3rem" }}>
                {lines.length > 1 && <button type="button" className="d-link-btn" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}>Remove</button>}
              </div>
              {o && (low || short) && <p className="s-field__err" style={{ gridColumn: "1 / -1" }}>{low ? `The lowest price you can set is ${rs(o.lowestCents)}. ` : ""}{short ? `Only ${o.stock} in stock.` : ""}</p>}
            </div>
          ))}
          {f.lines && <p className="s-field__err" role="alert">{f.lines}</p>}
          {lines.length < 20 && <div><button type="button" className="s-btn s-btn--sm s-btn--line" onClick={() => setLines((ls) => [...ls, { variantId: first.variantId, qty: "1", price: String(first.priceCents / 100) }])}><Icon id="plus" size={14} /> Add another product</button></div>}
        </section>

        <section className="o-card" aria-labelledby="mo-c">
          <h2 id="mo-c">Customer</h2>
          <div className="s-field">
            <label htmlFor="mo-channel">Where the order came from</label>
            <select id="mo-channel" name="channel" defaultValue="whatsapp" aria-invalid={!!f.channel}>
              {MANUAL_CHANNELS.map((c) => <option key={c} value={c}>{CHANNEL_LABEL[c]}</option>)}
            </select>
          </div>
          {input("customerName", "Customer name", { autoComplete: "off", maxLength: 80 })}
          <div className="s-row2">
            {input("customerPhone", "Mobile number", { inputMode: "tel", placeholder: "07X XXX XXXX" })}
            {input("customerPhone2", <>Another number {opt}</>, { inputMode: "tel" })}
          </div>
          {input("address", "Address", { placeholder: "House number, street", maxLength: 200 })}
          <div className="s-row2">
            {input("city", "Town / city", { maxLength: 60 })}
            <div className="s-field">
              <label htmlFor="mo-district">District</label>
              <select id="mo-district" name="district" defaultValue="" aria-invalid={!!f.district}>
                <option value="">Choose…</option>
                {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
              </select>
              {f.district && <span className="s-field__err" role="alert">{f.district}</span>}
            </div>
          </div>
          {input("postalCode", <>Postal code {opt}</>, { inputMode: "numeric", maxLength: 5 })}
          <div className="s-field">
            <label htmlFor="mo-di">Note for the courier {opt}</label>
            <textarea id="mo-di" name="deliveryInstructions" rows={2} maxLength={300} />
          </div>
          <div className="s-field">
            <label htmlFor="mo-sn">Your note {opt} <span style={{ fontWeight: 400, color: "var(--muted)" }}>(only you and Gloma Online see it)</span></label>
            <textarea id="mo-sn" name="sellerNote" rows={2} maxLength={500} />
          </div>
          <fieldset className="mp">
            <legend className="s-label">Who pays?</legend>
            <div className="mp-opts" role="radiogroup">
              {([
                ["cod", "truck", "Customer pays on delivery", "The courier collects cash at the door."],
                ["balance", "wallet", "I pay now from my earnings", `Available: ${rs(balanceCents)}`],
                ["bank_transfer", "receipt", "I pay by bank transfer", "Upload the slip; Gloma Online checks it."],
              ] as const).map(([v, ic, t, d]) => (
                <label key={v} className="mp-opt" data-on={pay === v} data-off={v === "balance" && balanceCents <= 0}>
                  <input type="radio" name="pm" value={v} checked={pay === v} onChange={() => setPay(v)} disabled={v === "balance" && balanceCents <= 0} />
                  <span className="mp-ic"><Icon id={ic} size={20} /></span>
                  <span><b>{t}</b><small>{d}</small></span>
                </label>
              ))}
            </div>
            {pay !== "cod" && (
              <div className="mp-more">
                <p className="mp-tip"><Icon id="sparkle" size={15} /> Ordering for yourself? <button type="button" onClick={atCost}>Set every price to the lowest</button> so you pay only the company price and delivery.</p>
                {pay === "balance" && <p className={short ? "s-field__err" : "mp-ok"}>{short ? `Your balance (${rs(balanceCents)}) is less than ${rs(total)}. Choose bank transfer or cash on delivery.` : `${rs(total)} will be taken from your earnings when you create the order. If the order is cancelled it comes back.`}</p>}
                {pay === "bank_transfer" && (
                  <>
                    {bank ? (
                      <div className="mp-bank">
                        <p className="s-label">Transfer {rs(total)} to</p>
                        <dl><div><dt>Bank</dt><dd>{bank.bank}{bank.branch && `, ${bank.branch}`}</dd></div><div><dt>Account name</dt><dd>{bank.name}</dd></div><div><dt>Account number</dt><dd className="mono">{bank.number}</dd></div></dl>
                        <button type="button" className="s-btn s-btn--line s-btn--sm" onClick={() => { navigator.clipboard?.writeText(bank.number.replace(/\s/g, "")); setCopied(true); setTimeout(() => setCopied(false), 1600); }}><Icon id={copied ? "check" : "copy"} size={15} /> {copied ? "Copied" : "Copy number"}</button>
                      </div>
                    ) : <p className="s-field__err">Gloma Online hasn&apos;t added its bank details yet. Choose another way to pay for now.</p>}
                    <label className="mp-drop" data-has={!!slip}>
                      <input type="file" name="slip" accept="image/jpeg,image/png,application/pdf" onChange={(e) => setSlip(e.target.files?.[0] ?? null)} aria-invalid={!!f.slip} />
                      <Icon id={slip ? "check" : "plus"} size={22} />
                      <span>{slip ? <><b>{slip.name}</b><small>{(slip.size / 1024 / 1024).toFixed(1)} MB · tap to change</small></> : <><b>Upload the bank slip</b><small>Photo or PDF, up to 10 MB</small></>}</span>
                    </label>
                    {f.slip && <span className="s-field__err" role="alert">{f.slip}</span>}
                    {input("paymentReference", <>Transfer reference {opt}</>, { maxLength: 60, placeholder: "e.g. the number on the slip" })}
                  </>
                )}
                {f.payment && <span className="s-field__err" role="alert">{f.payment}</span>}
              </div>
            )}
          </fieldset>
        </section>
      </div>

      <aside className="o-card" aria-labelledby="mo-s" style={{ position: "sticky", top: "1rem" }}>
        <h2 id="mo-s">Summary</h2>
        <div className="o-money">
          {pay === "cod" ? <div><span>Customer pays</span><span className="mono">{rs(total)}</span></div>
            : <><div><span>You pay now</span><span className="mono">{rs(total)}</span></div><div><span>Courier collects</span><span className="mono">Rs 0</span></div></>}
          <div className="neg"><span>Company price</span><span className="mono">−{rs(smart)}</span></div>
          <div className="neg"><span>Delivery cost{parcels > 1 ? ` (${parcels} parcels)` : ""}</span><span className="mono">−{rs(deliveryCost)}</span></div>
          {charge > 0 && <div><span>Delivery charge to the customer</span><span className="mono">+{rs(charge)}</span></div>}
          <div className="total"><span>Estimated earnings</span><span className="mono">{rs(sales - smart - deliveryCost + charge)}</span></div>
        </div>
        {!delivery && <p className="s-field__err">Ordering isn&apos;t open yet: Gloma Online hasn&apos;t set the delivery figures.</p>}
        {state.error && <p className="s-field__err" role="alert">{state.error}</p>}
        <button className="s-btn s-btn--ink s-btn--block" type="submit" disabled={pending || !delivery || rows.some((r) => r.low || r.short || !r.qty) || short || (pay === "bank_transfer" && (!slip || !bank))}>
          {pending ? "Creating…" : pay === "balance" ? `Pay ${rs(total)} and create order` : pay === "bank_transfer" ? "Send slip and create order" : "Create order"}
        </button>
        <p className="o-sub">The order goes to Gloma Online for approval; once approved it is packed and sent.</p>
      </aside>
    </form>
  );
}
