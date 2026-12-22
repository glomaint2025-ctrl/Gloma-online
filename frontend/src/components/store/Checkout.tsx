"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icons";
import { rs } from "@/store/item";
import { MAX_QTY as MAX, useStore } from "@/store/state";
import { DISTRICTS } from "@/store/districts";
import { placeOrderAction, quoteCartAction, type CheckoutState } from "@/server/orders/actions";

type F = { customerName: string; customerPhone: string; customerPhone2: string; address: string; city: string; district: string; postalCode: string; deliveryInstructions: string };
const EMPTY: F = { customerName: "", customerPhone: "", customerPhone2: "", address: "", city: "", district: "", postalCode: "", deliveryInstructions: "" };
const PROBLEM: Record<string, string> = { unavailable: "No longer available: remove it to continue.", out_of_stock: "Sold out: remove it to continue.", not_enough: "Fewer left than you asked for." };

/** Same rules as the server (src/server/orders/validation.ts); the server checks again. */
function check(f: F) {
  const e: Partial<Record<keyof F, string>> = {};
  const phone = f.customerPhone.replace(/[\s()-]/g, "").replace(/^\+?94(?=\d{9}$)/, "0");
  if (f.customerName.trim().length < 2) e.customerName = "Enter the name for delivery.";
  if (!/^07\d{8}$/.test(phone)) e.customerPhone = "Enter a Sri Lankan mobile number, e.g. 077 123 4567.";
  if (f.customerPhone2.trim() && !/^0\d{9}$/.test(f.customerPhone2.replace(/[\s()-]/g, "").replace(/^\+?94(?=\d{9}$)/, "0"))) e.customerPhone2 = "Enter a Sri Lankan phone number, or leave it empty.";
  if (f.address.trim().length < 6) e.address = "Enter the house number and street.";
  if (f.city.trim().length < 2) e.city = "Enter the town or city.";
  if (!f.district) e.district = "Choose a district.";
  if (f.postalCode.trim() && !/^\d{5}$/.test(f.postalCode.trim())) e.postalCode = "Postal codes have 5 digits.";
  return e;
}

const newKey = () => (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9-]/g, "");

/** `deliveryCharge`: rupees per order, as set by Gloma Online; null while ordering isn't open. */
export default function Checkout({ deliveryCharge, only }: { deliveryCharge: number | null; only?: string }) {
  const { cart: all, shop, clear, drop, setQty, refresh, ready } = useStore();
  // "Order now" on a product opens checkout for that product alone; anything else in the cart stays there for later.
  const single = !!only && all.some((l) => l.key === only);
  const cart = single ? all.filter((l) => l.key === only) : all;
  const others = all.length - cart.length;
  const router = useRouter();
  const [f, setF] = useState<F>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof F, string>>>({});
  const [checked, setChecked] = useState(false);
  const [touched, setTouched] = useState<Partial<Record<keyof F, boolean>>>({});
  const [state, run, pending] = useActionState<CheckoutState, FormData>(placeOrderAction, {});
  // One key per checkout: pressing "Place order" twice, or retrying after a network error, never creates a second order.
  const [key] = useState(newKey);
  const err = { ...errors, ...(state.fields as Partial<Record<keyof F, string>> | undefined) };
  const sub = Math.round(cart.reduce((s, l) => s + l.price * l.qty, 0) * 100) / 100;
  const blocked = cart.some((l) => l.problem === "unavailable" || l.problem === "out_of_stock");
  const sources = useMemo(() => new Set(cart.map((l) => l.shop ?? "smarttime")).size, [cart]);
  const delivery = (deliveryCharge ?? 0) * sources;
  const total = Math.round((sub + delivery) * 100) / 100;
  const set = (k: keyof F) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  // Current prices and stock from the server when the page opens.
  const asked = useRef(false);
  useEffect(() => {
    if (!ready || asked.current || !cart.length) return;
    asked.current = true;
    quoteCartAction(cart.map((l) => ({ shop: l.shop, variantId: l.variantId, qty: l.qty }))).then((q) => { if (q.length) refresh(q); setChecked(true); });
  }, [ready, cart, refresh]);

  useEffect(() => { if (state.cart) refresh(state.cart); }, [state.cart, refresh]);
  useEffect(() => {
    if (state.done && state.next) { if (single) drop([only!]); else clear(); router.replace(state.next); }
  }, [state, clear, drop, single, only, router]);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const er = check(f);
    setErrors(er);
    setTouched(Object.fromEntries(Object.keys(EMPTY).map((k) => [k, true])));
    if (Object.keys(er).length) { document.getElementById(`co-${Object.keys(er)[0]}`)?.focus(); return; }
    const fd = new FormData(e.currentTarget);
    fd.set("lines", JSON.stringify(cart.map((l) => ({ shop: l.shop, variantId: l.variantId, qty: l.qty, price: l.price }))));
    fd.set("idempotencyKey", key);
    startTransition(() => run(fd));
  };

  if (state.done) {
    return <div className="s-wrap"><div className="s-done"><div className="s-done__icon"><Icon id="check" size={34} /></div><h1>Order placed</h1><p>Opening your order…</p></div></div>;
  }

  if (ready && cart.length === 0) {
    return (
      <div className="s-wrap">
        <div className="s-done">
          <div className="s-done__icon" style={{ background: "var(--paper-2)", color: "var(--ink)" }}><Icon id="bag" size={30} /></div>
          <h1>Your cart is empty</h1>
          <p>{shop ? "Add a product or two, then come back to check out." : "Open the link the shop sent you, and add a product."}</p>
          {shop && <Link className="s-btn s-btn--ink" href={`/s/${shop.handle}`} style={{ marginTop: "1.6rem" }}>Go to {shop.name}</Link>}
        </div>
      </div>
    );
  }

  // An error shows once the person has left the field (or pressed Place order), not while they type.
  const live = check(f);
  const shown = (k: keyof F) => (touched[k] ? live[k] : undefined) ?? (state.fields as Partial<Record<keyof F, string>> | undefined)?.[k];
  const ok = (k: keyof F) => touched[k] && !live[k] && !!f[k].trim();
  const done = { contact: !live.customerName && !live.customerPhone && !live.customerPhone2, address: !live.address && !live.city && !live.district && !live.postalCode };
  const field = (k: keyof F, label: React.ReactNode, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="s-field co-field" data-ok={ok(k)}>
      <label htmlFor={`co-${k}`}>{label}</label>
      <span className="co-in">
        <input id={`co-${k}`} name={k} value={f[k]} onChange={set(k)} onBlur={() => setTouched((t) => ({ ...t, [k]: true }))} aria-invalid={!!shown(k)} aria-describedby={shown(k) ? `co-${k}-e` : undefined} {...props} />
        <Icon id="check" size={16} />
      </span>
      {shown(k) && <span id={`co-${k}-e`} className="s-field__err">{shown(k)}</span>}
    </div>
  );
  const opt = <span className="co-opt">(optional)</span>;
  const items = cart.reduce((s, l) => s + l.qty, 0);
  const placeLabel = pending ? "Placing your order…" : `Place order · ${rs(total)}`;
  const canPlace = !(pending || blocked || !ready || deliveryCharge === null);

  return (
    <div className="s-wrap co">
      <header className="co-top">
        <div>
          <p className="co-kicker"><Icon id="shield" size={15} /> Safe checkout · no account needed</p>
          <h1>Checkout</h1>
        </div>
        <ol className="co-steps" aria-label="Steps">
          <li data-on="done"><i><Icon id="check" size={14} /></i>Cart</li>
          <li data-on={done.contact ? "done" : "now"}><i>{done.contact ? <Icon id="check" size={14} /> : 2}</i>Contact</li>
          <li data-on={done.address ? "done" : done.contact ? "now" : undefined}><i>{done.address ? <Icon id="check" size={14} /> : 3}</i>Address</li>
          <li data-on={done.contact && done.address ? "now" : undefined}><i>4</i>Pay on delivery</li>
        </ol>
      </header>

      <div className="s-checkout">
        <form id="co-form" className="s-form co-form" onSubmit={submit} noValidate aria-busy={pending}>
          {deliveryCharge === null && <div className="s-note co-note" role="status"><Icon id="clock" size={20} /><span><b>Ordering opens soon.</b> You can look around and fill in your cart; you can place your order once it opens.</span></div>}
          {state.error && <div className="s-note s-note--bad co-note" role="alert"><Icon id="shield" size={20} /><span>{state.error}</span></div>}

          <section className="co-card" data-done={done.contact} aria-labelledby="co-h1">
            <h2 id="co-h1"><span className="co-num">{done.contact ? <Icon id="check" size={15} /> : 1}</span> Who is it for?</h2>
            {field("customerName", "Full name", { autoComplete: "name", placeholder: "Name of the person receiving it" })}
            <div className="s-row2">
              {field("customerPhone", "Mobile number", { autoComplete: "tel", inputMode: "tel", placeholder: "07X XXX XXXX" })}
              {field("customerPhone2", <>Another number {opt}</>, { inputMode: "tel" })}
            </div>
            <p className="co-hint"><Icon id="phone" size={14} /> The shop may call this number to confirm before sending.</p>
          </section>

          <section className="co-card" data-done={done.address} aria-labelledby="co-h2">
            <h2 id="co-h2"><span className="co-num">{done.address ? <Icon id="check" size={15} /> : 2}</span> Where should it go?</h2>
            {field("address", "Address", { autoComplete: "street-address", placeholder: "House number, street" })}
            <div className="s-row2">
              {field("city", "Town / city", { autoComplete: "address-level2" })}
              <div className="s-field co-field" data-ok={touched.district && !live.district}>
                <label htmlFor="co-district">District</label>
                <span className="co-in">
                  <select id="co-district" name="district" value={f.district} onChange={(e) => { set("district")(e); setTouched((t) => ({ ...t, district: true })); }} aria-invalid={!!shown("district")} aria-describedby={shown("district") ? "co-district-e" : undefined}>
                    <option value="">Choose…</option>
                    {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
                  </select>
                </span>
                {shown("district") && <span id="co-district-e" className="s-field__err">{shown("district")}</span>}
              </div>
            </div>
            {field("postalCode", <>Postal code {opt}</>, { autoComplete: "postal-code", inputMode: "numeric", maxLength: 5 })}
            <div className="s-field">
              <label htmlFor="co-deliveryInstructions">Note for the courier {opt}</label>
              <textarea id="co-deliveryInstructions" name="deliveryInstructions" value={f.deliveryInstructions} onChange={set("deliveryInstructions")} maxLength={300} placeholder="Landmark, best time to call…" />
              {err.deliveryInstructions && <span className="s-field__err">{err.deliveryInstructions}</span>}
            </div>
          </section>

          <section className="co-card" aria-labelledby="co-h3">
            <h2 id="co-h3"><span className="co-num">3</span> How will you pay?</h2>
            <label className="co-pay">
              <input type="radio" name="pay" value="cod" defaultChecked />
              <i><Icon id="wallet" size={22} /></i>
              <span><b>Cash on delivery</b>Pay the courier when your order arrives. Nothing to pay now.</span>
              <Icon id="check" size={18} />
            </label>
            <p className="co-hint">Card and bank transfer aren&apos;t available yet.</p>
          </section>

          <p className="s-fine">{sources > 1 ? `Your cart has products from ${sources} shops, so this places ${sources} orders. ` : ""}We use your details only to deliver your order.</p>
          <button className="s-btn s-btn--ink s-btn--block co-place co-place--form" type="submit" disabled={!canPlace}>{placeLabel}</button>
        </form>

        <aside className="s-receipt co-sum" aria-label="Order summary">
          <div className="s-receipt__head"><b>Your order</b><span>{items} item{items === 1 ? "" : "s"}</span></div>
          {single && others > 0 && (
            <p className="co-only"><Icon id="bag" size={15} /><span>Only this product. Your cart has {others} other item{others === 1 ? "" : "s"}, kept for later. <Link href="/checkout">Check out everything</Link></span></p>
          )}
          <ul className="s-receipt__lines">
            {cart.map((l) => (
              <li key={l.key} className="s-receipt__line" style={{ ["--tint" as string]: l.tint }} data-problem={l.problem ?? undefined}>
                {l.img ? <img src={l.img} alt="" width={60} height={60} /> : <span className="s-noimg" style={{ width: 60, height: 60 }} />}
                <div>
                  <b className="co-line__name">{l.name}{l.option && <span> · {l.option}</span>}</b>
                  <span className="co-line__each">{rs(l.price)} each</span>
                  {l.problem && <span className="s-field__err" style={{ display: "block" }}>{PROBLEM[l.problem] ?? "Check this item."}</span>}
                  <div className="co-qty" role="group" aria-label={`Quantity of ${l.name}`}>
                    <button type="button" onClick={() => setQty(l.key, l.qty - 1)} aria-label={l.qty === 1 ? `Remove ${l.name}` : `One less ${l.name}`}><Icon id={l.qty === 1 ? "trash" : "minus"} size={14} /></button>
                    <span aria-live="polite">{l.qty}</span>
                    <button type="button" onClick={() => setQty(l.key, l.qty + 1)} disabled={l.qty >= Math.min(l.max || MAX, MAX)} aria-label={`One more ${l.name}`}><Icon id="plus" size={14} /></button>
                  </div>
                </div>
                <span className="co-line__sum">{rs(Math.round(l.price * l.qty * 100) / 100)}</span>
              </li>
            ))}
          </ul>
          <div className="s-sum">
            <div><span>Subtotal</span><span>{rs(sub)}</span></div>
            <div><span>Delivery</span><span>{deliveryCharge === null ? "Shown when ordering opens" : delivery === 0 ? "Free" : rs(delivery)}</span></div>
            <div className="total"><span>Pay on delivery</span><span key={total} className="co-total">{rs(total)}</span></div>
          </div>
          <div className="co-sum__foot">
            <button className="s-btn s-btn--ink s-btn--block co-place co-place--sum" type="submit" form="co-form" disabled={!canPlace}>{placeLabel}</button>
            <ul className="co-trust">
              <li><Icon id="wallet" size={16} /> Pay cash when it arrives</li>
              <li><Icon id="truck" size={16} /> Island-wide delivery</li>
              <li><Icon id="box" size={16} /> Track your order with its link</li>
            </ul>
            {checked && <p className="s-fine"><Icon id="check" size={13} /> Prices and stock checked just now.</p>}
          </div>
        </aside>
      </div>
    </div>
  );
}
