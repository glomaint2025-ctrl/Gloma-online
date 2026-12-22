"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { registerSupplierAction } from "@/server/supplier/actions";
import { bankSchema, DISTRICTS } from "@/server/auth/validation";
import type { FormState } from "@/server/auth/actions";
import { ArrowRight, Icon } from "@/components/ui/Icons";
import PasswordInput from "./PasswordInput";
import { BankFields } from "./AuthForms";
import AgreementLink from "@/components/legal/AgreementLink";
import AgreementReader from "@/components/legal/AgreementReader";

const F = ({ id, name, label, err, hint, ...rest }: { id: string; name: string; label: React.ReactNode; err?: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) => (
  <div className="s-field">
    <label htmlFor={id}>{label}</label>
    <input id={id} name={name} aria-invalid={!!err} {...rest} />
    {err ? <span className="s-field__err" role="alert">{err}</span> : hint ? <span className="s-field__hint">{hint}</span> : null}
  </div>
);
const Opt = ({ children }: { children: React.ReactNode }) => <span style={{ fontWeight: 400, color: "var(--muted)" }}>{children}</span>;

const STEPS = ["Business", "Delivery", "Bank", "You"] as const;
const STEP_OF: Record<string, number> = { businessName: 0, legalName: 0, registrationNo: 0, district: 0, address: 0, fulfilment: 1, warehouseAddress: 1, warehouseDistrict: 1, bankName: 2, branchName: 2, accountName: 2, accountNumber: 2 };

export default function SupplierSignup() {
  const [s, action, pending] = useActionState(registerSupplierAction, {} as FormState);
  const v = s.values ?? {};
  const [step, setStep] = useState(0);
  const [ship, setShip] = useState(v.fulfilment ?? "");
  const [same, setSame] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [local, setLocal] = useState<Record<string, string>>({});
  const f = { ...(s.fields ?? {}), ...local };
  const form = useRef<HTMLFormElement>(null);
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const keys = Object.keys(s.fields ?? {});
    if (keys.length) setStep(Math.min(...keys.map((k) => STEP_OF[k] ?? 3)));
    if (s.values?.fulfilment) setShip(s.values.fulfilment);
  }, [s]);

  const go = (n: number) => { setStep(n); top.current?.scrollIntoView({ block: "start", behavior: "smooth" }); };
  const check = (n: number) => {
    const d = Object.fromEntries(new FormData(form.current!).entries()) as Record<string, string>;
    const e: Record<string, string> = {};
    const t = (k: string) => (d[k] ?? "").trim();
    if (n === 0) {
      if (t("businessName").length < 2) e.businessName = "Enter your business name.";
      if (!t("district")) e.district = "Choose your district.";
      if (t("address").length < 5) e.address = "Enter your business address.";
    } else if (n === 1) {
      if (!ship) e.fulfilment = "Choose how your orders are shipped.";
      if (ship === "supplier_direct" && !same) {
        if (t("warehouseAddress").length < 5) e.warehouseAddress = "Enter the address your orders ship from.";
        if (!t("warehouseDistrict")) e.warehouseDistrict = "Choose the warehouse district.";
      }
    } else if (n === 2) {
      const b = bankSchema.safeParse(d);
      if (!b.success) for (const i of b.error.issues) e[String(i.path[0])] ??= i.message;
    }
    setLocal(e);
    if (!Object.keys(e).length) go(n + 1);
  };
  const clear = (k: string) => () => setLocal((o) => { if (!o[k]) return o; const c = { ...o }; delete c[k]; return c; });
  const nav = (n: number) => (
    <div className="au-nav">
      {n > 0 && <button className="s-btn s-btn--line" type="button" onClick={() => go(n - 1)}>Back</button>}
      <button className="s-btn s-btn--ink" type="button" onClick={() => check(n)}>Continue <ArrowRight size={16} /></button>
    </div>
  );

  return (
    <div className="s-auth__box" ref={top}>
      <ol className="au-steps au-steps--4" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
        {STEPS.map((t, i) => (
          <li key={t} data-state={i < step ? "done" : i === step ? "now" : "next"} aria-current={i === step ? "step" : undefined}>
            <span>{i < step ? <Icon id="check" size={14} /> : i + 1}</span><em>{t}</em>
          </li>
        ))}
      </ol>
      <form ref={form} className="s-form" action={action} noValidate onChange={(e) => clear((e.target as unknown as HTMLInputElement).name)()}
        onSubmit={(e) => { if (step < 3) { e.preventDefault(); check(step); } }}>
        <div className="au-step" hidden={step !== 0}>
          <span className="au-ic" aria-hidden="true"><Icon id="box" size={22} /></span>
          <h1>Become a supplier</h1>
          <p>Sell your products through resellers across Sri Lanka. We check every supplier before products go live.</p>
          <F id="sp-biz" name="businessName" label="Business name" autoComplete="organization" defaultValue={v.businessName} err={f.businessName} />
          <div className="au-two">
            <F id="sp-legal" name="legalName" label={<>Registered name <Opt>(if different)</Opt></>} defaultValue={v.legalName} err={f.legalName} />
            <F id="sp-reg" name="registrationNo" label={<>Registration no. <Opt>(optional)</Opt></>} defaultValue={v.registrationNo} err={f.registrationNo} />
          </div>
          <div className="s-field">
            <label htmlFor="sp-district">District</label>
            <select id="sp-district" name="district" defaultValue={v.district ?? ""} aria-invalid={!!f.district}>
              <option value="">Choose…</option>
              {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
            </select>
            {f.district && <span className="s-field__err" role="alert">{f.district}</span>}
          </div>
          <F id="sp-addr" name="address" label="Business address" autoComplete="street-address" placeholder="No, street, city" defaultValue={v.address} err={f.address} />
          {nav(0)}
        </div>

        <div className="au-step" hidden={step !== 1}>
          <span className="au-ic" aria-hidden="true"><Icon id="truck" size={22} /></span>
          <h1>Warehouse and delivery</h1>
          <p>Choose how orders reach customers. You can change this later.</p>
          <fieldset className="au-cards" aria-invalid={!!f.fulfilment}>
            <legend className="sr-only">How will orders reach customers?</legend>
            <label data-on={ship === "supplier_direct"}>
              <input type="radio" name="fulfilment" value="supplier_direct" checked={ship === "supplier_direct"} onChange={() => setShip("supplier_direct")} />
              <Icon id="truck" size={20} /><b>I ship from my warehouse</b><small>We send you the order; you pack it and hand it to the courier.</small>
            </label>
            <label data-on={ship === "gloma_fulfilment"}>
              <input type="radio" name="fulfilment" value="gloma_fulfilment" checked={ship === "gloma_fulfilment"} onChange={() => setShip("gloma_fulfilment")} />
              <Icon id="box" size={20} /><b>Store at Gloma warehouse</b><small>You send stock to us; we pack and deliver every order.</small>
            </label>
            {f.fulfilment && <span className="s-field__err" role="alert">{f.fulfilment}</span>}
          </fieldset>
          {ship === "supplier_direct" && (
            <div className="au-reveal">
              <label className="s-check"><input type="checkbox" name="sameAddress" checked={same} onChange={(e) => setSame(e.target.checked)} /><span>My warehouse is at my business address</span></label>
              {!same && <>
                <F id="sp-wh" name="warehouseAddress" label="Warehouse address" defaultValue={v.warehouseAddress} err={f.warehouseAddress} hint="Couriers pick up orders from here." />
                <div className="s-field">
                  <label htmlFor="sp-whd">Warehouse district</label>
                  <select id="sp-whd" name="warehouseDistrict" defaultValue={v.warehouseDistrict ?? ""} aria-invalid={!!f.warehouseDistrict}>
                    <option value="">Choose…</option>
                    {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
                  </select>
                  {f.warehouseDistrict && <span className="s-field__err" role="alert">{f.warehouseDistrict}</span>}
                </div>
              </>}
            </div>
          )}
          {nav(1)}
        </div>

        <div className="au-step" hidden={step !== 2}>
          <span className="au-ic" aria-hidden="true"><Icon id="wallet" size={22} /></span>
          <h1>Bank account</h1>
          <p>Your sales money is paid here after courier COD is settled.</p>
          <BankFields prefix="sp" v={v} errs={f} />
          {nav(2)}
        </div>

        <div className="au-step" hidden={step !== 3}>
          <span className="au-ic" aria-hidden="true"><Icon id="user" size={22} /></span>
          <h1>Owner and sign-in</h1>
          <p>Next you confirm your email and upload your business documents. We email you when you are approved.</p>
          <F id="sp-name" name="fullName" label="Owner's full name" autoComplete="name" defaultValue={v.fullName} err={f.fullName} />
          <div className="au-two">
            <F id="sp-phone" name="phone" label="Mobile number" inputMode="tel" autoComplete="tel" placeholder="07X XXX XXXX" defaultValue={v.phone} err={f.phone} />
            <F id="sp-email" name="email" type="email" label="Email" autoComplete="email" placeholder="you@business.lk" defaultValue={v.email} err={f.email} />
          </div>
          <div className="s-field"><label htmlFor="sp-pw">Password</label><PasswordInput meter id="sp-pw" name="password" autoComplete="new-password" aria-invalid={!!f.password} />{f.password ? <span className="s-field__err" role="alert">{f.password}</span> : <span className="s-field__hint">At least 10 characters, with a number or symbol.</span>}</div>
          <AgreementReader slugs={["supplier-agreement", "terms", "privacy"]} />
          <div className="au-agree" data-on={agreed}>
            <input id="sp-agree" type="checkbox" name="acceptTerms" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} aria-invalid={!!f.acceptTerms} />
            <span><label htmlFor="sp-agree">I confirm these details are correct, and I have read and agree to the</label> <AgreementLink slug="supplier-agreement" onAgree={() => setAgreed(true)} />, <AgreementLink slug="terms" onAgree={() => setAgreed(true)} /> and <AgreementLink slug="privacy" onAgree={() => setAgreed(true)} />.</span>
          </div>
          {f.acceptTerms && <p className="s-field__err" role="alert">{f.acceptTerms}</p>}
          {s.error && <p className="s-field__err" role="alert">{s.error}</p>}
          <div className="au-nav">
            <button className="s-btn s-btn--line" type="button" onClick={() => go(2)}>Back</button>
            <button className="s-btn s-btn--ink" type="submit" disabled={pending} aria-busy={pending}>{pending ? <><span className="si-spin" aria-hidden="true" /> Creating…</> : <>Apply as a supplier <ArrowRight size={16} /></>}</button>
          </div>
        </div>
      </form>
      <p className="s-auth__alt">Already a supplier? <Link href="/signin">Sign in</Link> · Want to sell instead? <Link href="/create-shop">Create a shop</Link></p>
    </div>
  );
}
