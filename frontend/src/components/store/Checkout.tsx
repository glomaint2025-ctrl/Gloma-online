"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Icon } from "@/components/ui/Icons";
import { rs } from "@/store/item";
import { MAX_QTY as MAX, useStore } from "@/store/state";
import { DISTRICTS } from "@/store/districts";
import { placeOrderAction, quoteCartAction, type CheckoutState, type QuoteLine } from "@/server/orders/actions";

type F = { customerName: string; customerPhone: string; customerPhone2: string; customerEmail: string; address: string; city: string; district: string; postalCode: string; deliveryInstructions: string };
const EMPTY: F = { customerName: "", customerPhone: "", customerPhone2: "", customerEmail: "", address: "", city: "", district: "", postalCode: "", deliveryInstructions: "" };
const PROBLEM: Record<string, string> = { unavailable: "No longer available: remove it to continue.", out_of_stock: "Sold out: remove it to continue.", not_enough: "Fewer left than you asked for." };

/** Same rules as the server (src/server/orders/validation.ts); the server checks again. */
function check(f: F) {
  const e: Partial<Record<keyof F, string>> = {};
  const phone = f.customerPhone.replace(/[\s()-]/g, "").replace(/^\+?94(?=\d{9}$)/, "0");
  if (f.customerName.trim().length < 2) e.customerName = "Enter the name for delivery.";
  if (!/^07\d{8}$/.test(phone)) e.customerPhone = "Enter a Sri Lankan mobile number, e.g. 077 123 4567.";
  if (f.customerPhone2.trim() && !/^0\d{9}$/.test(f.customerPhone2.replace(/[\s()-]/g, "").replace(/^\+?94(?=\d{9}$)/, "0"))) e.customerPhone2 = "Enter a Sri Lankan phone number, or leave it empty.";
  if (f.customerEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.customerEmail.trim())) e.customerEmail = "Enter a valid email address, or leave it empty.";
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
  // Delivery is charged once per shop: the highest charge among its products (the server works it out the same way).
  const [ship, setShip] = useState<Record<string, number>>({});
  const sources = new Set(cart.map((l) => l.shop ?? "smarttime")).size;
  const delivery = useMemo(() => {
    const by = new Map<string, number>();
    for (const l of cart) by.set(l.shop ?? "smarttime", Math.max(by.get(l.shop ?? "smarttime") ?? 0, ship[l.variantId] ?? deliveryCharge ?? 0));
    return Math.round([...by.values()].reduce((s, n) => s + n, 0) * 100) / 100;
  }, [cart, ship, deliveryCharge]);
  const total = Math.round((sub + delivery) * 100) / 100;
  const set = (k: keyof F) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  // What's in the parcel: open beside the form on wide screens, folded above it on phones.
  const [list, setList] = useState(false);
  useEffect(() => { if (window.matchMedia("(min-width: 901px)").matches) setList(true); }, []);
  const [more, setMore] = useState(false);

  const apply = useCallback((q: QuoteLine[]) => {
    refresh(q);
    setShip((o) => ({ ...o, ...Object.fromEntries(q.flatMap((l) => (l.delivery === null ? [] : [[l.variantId, l.delivery]]))) }));
  }, [refresh]);
  // Current prices and stock from the server when the page opens.
  const asked = useRef(false);
  useEffect(() => {
    if (!ready || asked.current || !cart.length) return;
    asked.current = true;
    quoteCartAction(cart.map((l) => ({ shop: l.shop, variantId: l.variantId, qty: l.qty }))).then((q) => { if (q.length) apply(q); setChecked(true); });
  }, [ready, cart, apply]);

  useEffect(() => { if (state.cart) apply(state.cart); }, [state.cart, apply]);
  useEffect(() => {
    if (state.done && state.next) { if (single) drop([only!]); else clear(); router.replace(state.next); }
  }, [state, clear, drop, single, only, router]);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const er = check(f);
    setErrors(er);
    setTouched(Object.fromEntries(Object.keys(EMPTY).map((k) => [k, true])));
    if (Object.keys(er).length) {
      if (er.customerPhone2 || er.postalCode) flushSync(() => setMore(true)); // the field has to be showing to take the focus
      document.getElementById(`co-${Object.keys(er)[0]}`)?.focus();
      return;
    }
    const fd = new FormData(e.currentTarget);
    fd.set("lines", JSON.stringify(cart.map((l) => ({ shop: l.shop, variantId: l.variantId, qty: l.qty, price: l.price }))));
    fd.set("shownDelivery", String(delivery));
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
  const done = { contact: !live.customerName && !live.customerPhone && !live.customerPhone2 && !live.customerEmail, address: !live.address && !live.city && !live.district && !live.postalCode };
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
  const trouble = cart.some((l) => l.problem);
  const sums = deliveryCharge === null ? `Products ${rs(sub)}` : `Products ${rs(sub)} + delivery ${rs(delivery)}`;
  // The parcel's label, filled in while the customer types.
  const said = (k: keyof F, empty: string) => <span data-empty={!f[k].trim() || undefined}>{f[k].trim() || empty}</span>;

  return (
    <div className="ck">
      <div className="s-wrap ck__in">
        <aside className="ck-side" aria-label="Order summary">
          <div className="ck-box" data-ready={(done.contact && done.address) || undefined}>
            <div className="ck-label">
              <div aria-hidden="true">
                <small>Deliver to</small>
                <p className="ck-label__to">{said("customerName", "Name")}</p>
                <p>{said("address", "Address")}</p>
                <p>{said("city", "Town / city")}, {said("district", "District")}</p>
                <p>{said("customerPhone", "Mobile number")}</p>
              </div>
              <div className="ck-cod"><span><b>Cash on delivery</b><small>{sums}</small></span><strong key={total}>{rs(total)}</strong></div>
            </div>
          </div>
          <details className="ck-list" open={list || trouble} onToggle={(e) => setList(e.currentTarget.open)}>
            <summary><span>{items === 1 ? "1 item in this parcel" : `${items} items in this parcel`}</span><Icon id="chevron" size={18} /></summary>
            {single && others > 0 && (
              <p className="co-only"><Icon id="bag" size={15} /><span>Only this product. Your cart has {others} other item{others === 1 ? "" : "s"}, kept for later. <Link href="/checkout">Check out everything</Link></span></p>
            )}
            <ul>
              {cart.map((l) => (
                <li key={l.key} data-problem={l.problem ?? undefined}>
                  {l.img ? <img src={l.img} alt="" width={64} height={64} /> : <span className="s-noimg" style={{ width: 64, height: 64 }} />}
                  <div>
                    <b>{l.name}{l.option && <span> · {l.option}</span>}</b>
                    <small>{rs(l.price)} each</small>
                    {l.problem && <span className="s-field__err">{PROBLEM[l.problem] ?? "Check this item."}</span>}
                  </div>
                  <strong>{rs(Math.round(l.price * l.qty * 100) / 100)}</strong>
                  <div className="ck-qty" role="group" aria-label={`Quantity of ${l.name}`}>
                    <button type="button" onClick={() => setQty(l.key, l.qty - 1)} aria-label={l.qty === 1 ? `Remove ${l.name}` : `One less ${l.name}`}><Icon id={l.qty === 1 ? "trash" : "minus"} size={16} /></button>
                    <span aria-live="polite">{l.qty}</span>
                    <button type="button" onClick={() => setQty(l.key, l.qty + 1)} disabled={l.qty >= Math.min(l.max || MAX, MAX)} aria-label={`One more ${l.name}`}><Icon id="plus" size={16} /></button>
                  </div>
                </li>
              ))}
            </ul>
            <dl>
              <div><dt>Subtotal</dt><dd>{rs(sub)}</dd></div>
              <div><dt>Delivery</dt><dd>{deliveryCharge === null ? "Shown when ordering opens" : delivery === 0 ? "Free" : rs(delivery)}</dd></div>
            </dl>
            {checked && <p className="ck-fine"><Icon id="check" size={14} /> <span>Prices and stock checked just now.</span></p>}
          </details>
        </aside>

        <form className="ck-form" onSubmit={submit} noValidate aria-busy={pending}>
          <h1>Where do we send your parcel?</h1>
          {deliveryCharge === null && <div className="s-note co-note" role="status"><Icon id="clock" size={20} /><span><b>Ordering opens soon.</b> You can look around and fill in your cart; you can place your order once it opens.</span></div>}
          {state.error && <div className="s-note s-note--bad co-note" role="alert"><Icon id="shield" size={20} /><span>{state.error}</span></div>}

          {field("customerName", "Full name", { autoComplete: "name", placeholder: "Name of the person receiving it" })}
          {field("customerPhone", "Mobile number", { autoComplete: "tel", inputMode: "tel", placeholder: "07X XXX XXXX" })}
          <p className="ck-fine"><span>The shop may call this number to confirm before sending.</span></p>
          {field("customerEmail", <>Email {opt}</>, { type: "email", autoComplete: "email", inputMode: "email", placeholder: "you@example.com", maxLength: 200 })}
          <p className="ck-fine"><span>We email your delivery details here when the order is confirmed.</span></p>
          {field("address", "Address", { autoComplete: "street-address", placeholder: "House number, street" })}
          <div className="ck-two">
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

          <details className="ck-more" open={more || !!(shown("customerPhone2") || shown("postalCode") || err.deliveryInstructions)} onToggle={(e) => setMore(e.currentTarget.open)}>
            <summary><span>Add a note for the courier, postal code or second number</span><Icon id="plus" size={18} /></summary>
            <div className="s-field">
              <label htmlFor="co-deliveryInstructions">Note for the courier {opt}</label>
              <textarea id="co-deliveryInstructions" name="deliveryInstructions" value={f.deliveryInstructions} onChange={set("deliveryInstructions")} maxLength={300} placeholder="Landmark, best time to call…" />
              {err.deliveryInstructions && <span className="s-field__err">{err.deliveryInstructions}</span>}
            </div>
            <div className="ck-two">
              {field("postalCode", <>Postal code {opt}</>, { autoComplete: "postal-code", inputMode: "numeric", maxLength: 5 })}
              {field("customerPhone2", <>Another number {opt}</>, { inputMode: "tel" })}
            </div>
          </details>

          <div className="ck-pay"><i><Icon id="wallet" size={22} /></i><p><b>Cash on delivery</b><span>Pay the courier when your order arrives. Nothing to pay now.</span></p></div>
          <button className="ck-go" type="submit" disabled={!canPlace}>{placeLabel}</button>
          <p className="ck-fine"><span>{sources > 1 ? `Your cart has products from ${sources} shops, so this places ${sources} orders.` : "No account needed."}</span> <span>We use your details only to deliver your order.</span></p>
        </form>
      </div>
    </div>
  );
}
