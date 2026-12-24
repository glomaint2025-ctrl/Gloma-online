"use client";

import { useRouter } from "next/navigation";
import { startTransition, useTransition, useActionState, useEffect, useRef, useState } from "react";
import { fitUpload } from "@/lib/fit-upload";
import { Icon } from "@/components/ui/Icons";
import SuggestInput, { type Suggestion } from "@/components/ui/SuggestInput";
import { DISTRICTS } from "@/store/districts";
import { TOWNS } from "@/store/towns";
import { manualOrderAction } from "@/server/orders/actions";
import { orderCharge } from "@/server/orders/figures";
import { CHANNEL_LABEL, MANUAL_CHANNELS } from "@/server/orders/machine";

export type ManualOption = { variantId: string; label: string; name: string; option: string; thumb: string; sku: string; priceCents: number; smartCents: number; lowestCents: number; stock: number; deliveryCents: number | null; parcel: string };
type Line = { variantId: string; qty: string; price: string };

const rs = (cents: number) => `${cents < 0 ? "−" : ""}Rs ${(Math.abs(cents) / 100).toLocaleString("en-US", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
const toCents = (v: string) => { const m = /^\s*(\d{1,9})(?:\.(\d{1,2}))?\s*$/.exec(v.replace(/,/g, "")); return m ? Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0")) : null; };
const newKey = () => (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9-]/g, "");
const CHANNEL_IC: Record<string, string> = { facebook: "facebook", whatsapp: "phone", instagram: "camera", tiktok: "sparkle", phone: "phone", offline: "store" };

function Thumb({ o, size = 48 }: { o?: ManualOption; size?: number }) {
  return o?.thumb ? <img className="mo-thumb" src={o.thumb} alt="" width={size} height={size} style={{ width: size, height: size }} />
    : <span className="mo-thumb mo-thumb--none" style={{ width: size, height: size }} aria-hidden="true"><Icon id="box" size={18} /></span>;
}

/** Choose a product by name or photo: a search box over the shop's own products. */
function ProductPicker({ options, value, onPick, id }: { options: ManualOption[]; value: string; onPick: (o: ManualOption) => void; id: string }) {
  // A type-to-search box: the chosen product shows until you click it, then you type to find another.
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hi, setHi] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const cur = options.find((o) => o.variantId === value);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", off);
    return () => document.removeEventListener("mousedown", off);
  }, [open]);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = options.filter((o) => words.every((w) => `${o.label} ${o.sku}`.toLowerCase().includes(w)));
  const usable = list.filter((o) => o.stock > 0);
  const pick = (o: ManualOption) => { onPick(o); setOpen(false); setQ(""); input.current?.blur(); };
  const start = () => { if (!open) { setOpen(true); setQ(""); setHi(0); } };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); start(); setHi((h) => Math.min(h + 1, usable.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); if (open && usable[hi]) pick(usable[hi]); }
    else if (e.key === "Escape") { setOpen(false); setQ(""); }
  };
  const active = open ? usable[hi] : undefined;
  return (
    <div className="mo-pick" ref={box} data-open={open || undefined}>
      <div className="mo-pick__btn" onClick={() => { start(); input.current?.focus(); }}>
        {open ? <span className="mo-pick__ic" aria-hidden="true"><Icon id="search" size={18} /></span> : <Thumb o={cur} />}
        <span className="mo-pick__txt">
          <input ref={input} id={id} className="mo-pick__in" role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list"
            aria-activedescendant={active ? `${id}-o-${active.variantId}` : undefined} autoComplete="off" spellCheck={false}
            value={open ? q : cur?.name ?? ""} placeholder={open ? (cur ? `Type to find… (now: ${cur.name})` : "Type a product name") : "Choose a product"}
            onFocus={start} onChange={(e) => { setQ(e.target.value); setHi(0); setOpen(true); }} onKeyDown={key} />
          {!open && cur && <small>{cur.option ? `${cur.option} · ` : ""}{cur.stock > 0 ? `${cur.stock} in stock` : "Sold out"}</small>}
          {open && <small>{list.length} of {options.length} products{q ? ` match “${q}”` : ""}</small>}
        </span>
        <span className="mo-pick__chev" aria-hidden="true"><Icon id="arrowLeft" size={16} /></span>
      </div>
      {open && (
        <div className="mo-pop">
          <ul role="listbox" id={`${id}-list`} aria-label="Your products">
            {list.length === 0 && <li className="mo-pop__none">No product matches “{q}”.</li>}
            {list.map((o) => (
              <li key={o.variantId}>
                <button type="button" role="option" id={`${id}-o-${o.variantId}`} tabIndex={-1} aria-selected={o.variantId === value} data-hi={active?.variantId === o.variantId || undefined}
                  disabled={o.stock <= 0} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)}>
                  <Thumb o={o} size={42} />
                  <span><b>{o.name}</b><small>{o.option ? `${o.option} · ` : ""}{o.stock > 0 ? `${o.stock} in stock` : "Sold out"}</small></span>
                  <em>{rs(o.priceCents)}</em>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

const NOBODY = { customerName: "", customerPhone: "", customerPhone2: "", address: "", city: "", district: "", postalCode: "", senderName: "", senderPhone: "", senderAddress: "" };
type Person = typeof NOBODY;
type PersonField = keyof Person;
export type People = { customers: Omit<Person, "senderName" | "senderPhone" | "senderAddress">[]; senders: Pick<Person, "senderName" | "senderPhone" | "senderAddress">[] };
const TOP = 6; // suggestions shown at once
/** Every typed word starts a word of the text: "ka pe" finds "Kamal Perera". */
const fits = (text: string, typed: string) => { const w = text.toLowerCase().split(/[\s,./-]+/); return typed.toLowerCase().split(/[\s,./-]+/).filter(Boolean).every((t) => w.some((x) => x.startsWith(t))); };
const phoneDigits = (v: string) => v.replace(/\D/g, "").replace(/^94/, "0");

/** A seller's own order (WhatsApp, Facebook, phone…). Figures here are a live guide; the server works them out again. */
type Pay = "cod" | "balance" | "bank_transfer";
export type BankInfo = { bank: string; branch: string; name: string; number: string };

export default function ManualOrderForm({ shopId, options, delivery, balanceCents = 0, bank = null, people = { customers: [], senders: [] } }: {
  shopId: string; options: ManualOption[]; delivery: { costCents: number; chargeCents: number } | null; balanceCents?: number; bank?: BankInfo | null; people?: People;
}) {
  const [pay, setPay] = useState<Pay>("cod");
  const [slip, setSlip] = useState<File | null>(null);
  const [copied, setCopied] = useState(false);
  const router = useRouter();
  const [state, run, sending] = useActionState(manualOrderAction, {});
  const [preparing, prepare] = useTransition(); // a big slip photo is made smaller before it is sent
  const [tooBig, setTooBig] = useState<string | null>(null);
  const pending = sending || preparing;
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
  const parcels = new Set(rows.map((r) => r.o?.parcel).filter(Boolean)).size;
  const [channel, setChannel] = useState<string>("whatsapp");
  const step = (i: number, d: number) => setLines((ls) => ls.map((l, j) => { if (j !== i) return l; const o = options.find((x) => x.variantId === l.variantId); const n = Math.max(1, Math.min(Math.max(1, o?.stock ?? 1), 99, (Number(l.qty) || 0) + d)); return { ...l, qty: String(n) }; }));
  const deliveryCost = (delivery?.costCents ?? 0) * parcels;
  const charge = delivery ? orderCharge(rows.filter((r) => r.o).map((r) => r.o!.deliveryCents), delivery.chargeCents) : 0;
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
    const form = e.currentTarget;
    setTooBig(null);
    prepare(async () => {
      const problem = await fitUpload(fd, form);
      if (problem) setTooBig(problem); else startTransition(() => run(fd));
    });
  };

  const input = (name: string, label: React.ReactNode, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="s-field">
      <label htmlFor={`mo-${name}`}>{label}</label>
      <input id={`mo-${name}`} name={name} aria-invalid={!!f[name]} {...props} />
      {f[name] && <span className="s-field__err" role="alert">{f[name]}</span>}
    </div>
  );
  // What is typed about the customer and sender, and what can be suggested for it.
  const [who, setWho] = useState<Person>(NOBODY);
  const put = (patch: Partial<Person>) => setWho((w) => ({ ...w, ...patch }));
  const customers = (key: "customerName" | "customerPhone" | "address"): Suggestion[] => {
    const typed = who[key].trim();
    if (!typed) return [];
    const digits = phoneDigits(typed);
    if (key === "customerPhone" && digits.length < 3) return [];
    const hits = people.customers.filter((c) => (key === "customerPhone" ? c.customerPhone.includes(digits) : fits(c[key], typed)));
    if (hits.some((c) => c.customerPhone === who.customerPhone && c.address === who.address)) return []; // already filled in
    return hits.slice(0, TOP).map((c) => key === "address"
      ? { id: `${c.customerPhone}${c.address}`, label: c.address, sub: `${c.city}, ${c.district}`, pick: () => put({ address: c.address, city: c.city, district: c.district, postalCode: c.postalCode }) }
      : { id: `${c.customerPhone}${c.address}`, label: `${c.customerName} · ${c.customerPhone}`, sub: `${c.address}, ${c.city}`, pick: () => put(c) });
  };
  const sentTo = new Set(people.customers.map((x) => x.city.toLowerCase()));
  const towns = (): Suggestion[] => {
    const t = who.city.trim().toLowerCase();
    if (!t) return [];
    const hits = TOWNS.filter((x) => fits(x.town, t));
    if (hits.some((x) => x.town.toLowerCase() === t && x.district === who.district)) return [];
    // Towns this shop has sent to before come first, then each district's main town.
    const rank = (x: (typeof TOWNS)[number]) => (sentTo.has(x.town.toLowerCase()) ? 2 : 0) + (x.town === x.district ? 1 : 0);
    return hits.sort((a, b) => rank(b) - rank(a)).slice(0, TOP).map((x) => ({ id: x.town, label: x.town, sub: x.district, pick: () => put({ city: x.town, district: x.district }) }));
  };
  // Usually the same one or two people send, so these show as soon as the box is chosen.
  const senders = (key: "senderName" | "senderPhone" | "senderAddress"): Suggestion[] => {
    const typed = who[key].trim();
    return people.senders.filter((s) => !typed || (key === "senderPhone" ? s.senderPhone.includes(phoneDigits(typed)) : fits(s[key], typed)))
      .filter((s) => s.senderName !== who.senderName || s.senderPhone !== who.senderPhone || s.senderAddress !== who.senderAddress)
      .slice(0, TOP).map((s) => { const all = [s.senderName, s.senderPhone, s.senderAddress].filter(Boolean); return { id: all.join("|"), label: all[0], sub: all.slice(1).join(", ") || undefined, pick: () => put(s) }; });
  };
  const suggest = (name: PersonField, label: React.ReactNode, items: Suggestion[], icon: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="s-field">
      <label htmlFor={`mo-${name}`}>{label}</label>
      <SuggestInput {...props} id={`mo-${name}`} name={name} aria-invalid={!!f[name]} items={items} icon={icon} value={who[name]} onValue={(v) => put({ [name]: v })} />
      {f[name] && <span className="s-field__err" role="alert">{f[name]}</span>}
    </div>
  );
  const opt = <span style={{ fontWeight: 400, color: "var(--muted)" }}>(optional)</span>;

  if (!options.length) return <div className="d-card"><div className="s-empty"><h2>No products to sell yet</h2><p>Add products to your shop first, in Products: Discover.</p></div></div>;

  const head = (n: number, id: string, t: string, sub: string) => (
    <header className="mo-head"><span className="mo-head__n" aria-hidden="true">{n}</span><div><h2 id={id}>{t}</h2><p>{sub}</p></div></header>
  );

  return (
    <form className="o-grid mo" onSubmit={submit} noValidate aria-busy={pending}>
      <div className="mo-col">
        <section className="o-card mo-card" aria-labelledby="mo-p">
          {head(1, "mo-p", "Products", "Pick from your shop, then set how many and your price.")}
          <ul className="mo-lines">
            {rows.map(({ l, o, low, short, qty, price }, i) => (
              <li key={i} className="mo-line" data-bad={low || short}>
                <div className="mo-line__top">
                  <ProductPicker id={`mo-v-${i}`} options={options} value={l.variantId} onPick={(n) => set(i, { variantId: n.variantId, price: String(n.priceCents / 100), qty: "1" })} />
                  {lines.length > 1 && <button type="button" className="mo-x" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} aria-label={`Remove ${o?.name ?? "product"}`}><Icon id="close" size={16} /></button>}
                </div>
                <div className="mo-line__row">
                  <div className="mo-qty" role="group" aria-label="Quantity">
                    <button type="button" onClick={() => step(i, -1)} disabled={qty <= 1} aria-label="One less"><Icon id="minus" size={16} /></button>
                    <input id={`mo-q-${i}`} inputMode="numeric" aria-label="Quantity" value={l.qty} onChange={(e) => set(i, { qty: e.target.value.replace(/\D/g, "").slice(0, 2) })} aria-invalid={short} />
                    <button type="button" onClick={() => step(i, 1)} disabled={!!o && qty >= o.stock} aria-label="One more"><Icon id="plus" size={16} /></button>
                  </div>
                  <label className="mo-price" data-bad={low}>
                    <span className="sr-only">Selling price for one</span>
                    <span className="mo-price__rs" aria-hidden="true">Rs</span>
                    <input id={`mo-pr-${i}`} inputMode="decimal" value={l.price} onChange={(e) => set(i, { price: e.target.value })} aria-invalid={low} />
                    <small>each</small>
                  </label>
                  {o && price !== null && !low && <p className="mo-earn"><span>You earn</span><b>{rs((price - o.smartCents) * Math.max(1, qty))}</b></p>}
                </div>
                {o && (low || short) && <p className="mo-warn" role="alert"><Icon id="clock" size={14} /> {low ? `The lowest price you can set is ${rs(o.lowestCents)}. ` : ""}{short ? `Only ${o.stock} in stock.` : ""}</p>}
                {o && !low && !short && <p className="mo-hint">Lowest you can charge: {rs(o.lowestCents)}</p>}
              </li>
            ))}
          </ul>
          {f.lines && <p className="s-field__err" role="alert">{f.lines}</p>}
          {lines.length < 20 && <button type="button" className="mo-add" onClick={() => setLines((ls) => [...ls, { variantId: first.variantId, qty: "1", price: String(first.priceCents / 100) }])}><span><Icon id="plus" size={16} /></span> Add another product</button>}
        </section>

        <section className="o-card mo-card" aria-labelledby="mo-c">
          {head(2, "mo-c", "Customer", "Who it goes to. The courier calls this number.")}
          <fieldset className="mo-chans">
            <legend className="s-label">Where the order came from</legend>
            <div>
              {MANUAL_CHANNELS.map((c) => (
                <label key={c} className="mo-chan" data-on={channel === c}>
                  <input type="radio" name="channel" value={c} checked={channel === c} onChange={() => setChannel(c)} />
                  <Icon id={CHANNEL_IC[c] ?? "share"} size={16} />{CHANNEL_LABEL[c]}
                </label>
              ))}
            </div>
          </fieldset>
          <h3 className="mo-sub">Where to send it</h3>
          <div className="s-row2">
            {suggest("customerName", "Customer name", customers("customerName"), "user", { maxLength: 80, placeholder: "e.g. Kamal Perera" })}
            {suggest("customerPhone", "Mobile number", customers("customerPhone"), "user", { inputMode: "tel", placeholder: "07X XXX XXXX" })}
          </div>
          {input("customerEmail", <>Customer&apos;s email {opt}</>, { type: "email", inputMode: "email", maxLength: 200, autoComplete: "off", placeholder: "Gets the delivery details when the order is approved" })}
          {suggest("address", "Address", customers("address"), "home", { placeholder: "House number, street", maxLength: 200 })}
          <div className="s-row2">
            {suggest("city", "Town / city", towns(), "home", { maxLength: 60, placeholder: "e.g. Kandy" })}
            <div className="s-field">
              <label htmlFor="mo-district">District</label>
              <select id="mo-district" name="district" value={who.district} onChange={(e) => put({ district: e.target.value })} aria-invalid={!!f.district}>
                <option value="">Choose…</option>
                {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
              </select>
              {f.district && <span className="s-field__err" role="alert">{f.district}</span>}
            </div>
          </div>
          <h3 className="mo-sub">Who is sending it <small>(optional)</small></h3>
          <p className="mo-subhint">Printed on the parcel, so the customer knows who it is from.</p>
          <div className="s-row2">
            {suggest("senderName", <span>Sender&apos;s name</span>, senders("senderName"), "user", { maxLength: 80, placeholder: "e.g. Nimal Silva" })}
            {suggest("senderPhone", <span>Sender&apos;s phone</span>, senders("senderPhone"), "user", { inputMode: "tel", placeholder: "07X XXX XXXX" })}
          </div>
          {suggest("senderAddress", <span>Sender&apos;s address</span>, senders("senderAddress"), "home", { maxLength: 200, placeholder: "House number, street, town" })}
          <details className="mo-more" open={!!(f.customerPhone2 || f.postalCode || f.deliveryInstructions || f.sellerNote)}>
            <summary><Icon id="plus" size={15} /> Another number, postal code and notes <small>(optional)</small></summary>
            <div className="mo-more__in">
              <div className="s-row2">
                {input("customerPhone2", <>Another number {opt}</>, { inputMode: "tel", value: who.customerPhone2, onChange: (e) => put({ customerPhone2: e.target.value }) })}
                {input("postalCode", <>Postal code {opt}</>, { inputMode: "numeric", maxLength: 5, value: who.postalCode, onChange: (e) => put({ postalCode: e.target.value }) })}
              </div>
              <div className="s-field">
                <label htmlFor="mo-di">Note for the courier {opt}</label>
                <textarea id="mo-di" name="deliveryInstructions" rows={2} maxLength={300} placeholder="e.g. Call before coming, near the temple" />
              </div>
              <div className="s-field">
                <label htmlFor="mo-sn">Your note {opt} <span style={{ fontWeight: 400, color: "var(--muted)" }}>(only you and Gloma Online see it)</span></label>
                <textarea id="mo-sn" name="sellerNote" rows={2} maxLength={500} />
              </div>
            </div>
          </details>
        </section>

        <section className="o-card mo-card" aria-labelledby="mo-pay">
          {head(3, "mo-pay", "Payment", "Who pays, and how.")}
          <fieldset className="mp">
            <legend className="sr-only">Who pays?</legend>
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
                      <input type="file" name="slip" accept="image/jpeg,image/png,application/pdf" onChange={(e) => { setSlip(e.target.files?.[0] ?? null); setTooBig(null); }} aria-invalid={!!f.slip} />
                      <Icon id={slip ? "check" : "plus"} size={22} />
                      <span>{slip ? <><b>{slip.name}</b><small>{(slip.size / 1024 / 1024).toFixed(1)} MB · tap to change</small></> : <><b>Upload the bank slip</b><small>Photo, or a PDF up to 4 MB</small></>}</span>
                    </label>
                    {(tooBig || f.slip) && <span className="s-field__err" role="alert">{tooBig ?? f.slip}</span>}
                    {input("paymentReference", <>Transfer reference {opt}</>, { maxLength: 60, placeholder: "e.g. the number on the slip" })}
                  </>
                )}
                {f.payment && <span className="s-field__err" role="alert">{f.payment}</span>}
              </div>
            )}
          </fieldset>
        </section>
      </div>

      <aside className="o-card mo-side" aria-labelledby="mo-s">
        <h2 id="mo-s">Summary</h2>
        <ul className="mo-sum">
          {rows.filter((r) => r.o).map(({ o, qty, price }, i) => (
            <li key={i}><Thumb o={o} size={40} /><span><b>{o!.name}</b><small>{o!.option ? `${o!.option} · ` : ""}× {qty || 0}</small></span><em>{rs((price ?? 0) * qty)}</em></li>
          ))}
        </ul>
        <div className="o-money">
          {pay === "cod" ? <div><span>Customer pays</span><span className="mono">{rs(total)}</span></div>
            : <><div><span>You pay now</span><span className="mono">{rs(total)}</span></div><div><span>Courier collects</span><span className="mono">Rs 0</span></div></>}
          <div className="neg"><span>Company price</span><span className="mono">−{rs(smart)}</span></div>
          <div className="neg"><span>Delivery cost{parcels > 1 ? ` (${parcels} parcels)` : ""}</span><span className="mono">−{rs(deliveryCost)}</span></div>
          {charge > 0 && <div><span>Delivery charge to the customer</span><span className="mono">+{rs(charge)}</span></div>}
        </div>
        <div className="mo-earnbox" data-neg={sales - smart - deliveryCost + charge < 0}><span>Estimated earnings</span><b>{rs(sales - smart - deliveryCost + charge)}</b></div>
        {!delivery && <p className="mo-closed"><Icon id="clock" size={16} /> Ordering isn&apos;t open yet: Gloma Online hasn&apos;t set the delivery figures.</p>}
        {state.error && <p className="s-field__err" role="alert">{state.error}</p>}
        <button className="s-btn s-btn--ink s-btn--block" type="submit" disabled={pending || !delivery || rows.some((r) => r.low || r.short || !r.qty) || short || (pay === "bank_transfer" && (!slip || !bank))}>
          {pending ? "Creating…" : pay === "balance" ? `Pay ${rs(total)} and create order` : pay === "bank_transfer" ? "Send slip and create order" : "Create order"}
        </button>
        <p className="o-sub">The order goes to Gloma Online for approval; once approved it is packed and sent.</p>
      </aside>
    </form>
  );
}
