"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { registerSupplierAction } from "@/server/supplier/actions";
import { bankSchema, DISTRICTS } from "@/server/auth/validation";
import type { FormState } from "@/server/auth/actions";
import { ArrowRight, Icon } from "@/components/ui/Icons";
import PasswordInput from "./PasswordInput";
import { keepValues } from "./keepValues";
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

const STEPS = ["Business", "Bank", "You"] as const;
const STEP_OF: Record<string, number> = { businessName: 0, legalName: 0, registrationNo: 0, district: 0, address: 0, bankName: 1, branchName: 1, accountName: 1, accountNumber: 1, accountNumberAgain: 1 };
const SHOWN = new Set([...Object.keys(STEP_OF), "fullName", "phone", "email", "password", "acceptTerms"]);

export default function SupplierSignup() {
  const [s, action, pending] = useActionState(registerSupplierAction, {} as FormState);
  const v = s.values ?? {};
  const [step, setStep] = useState(0);
  const [agreed, setAgreed] = useState(false);
  const [local, setLocal] = useState<Record<string, string>>({});
  const f = { ...(s.fields ?? {}), ...local };
  const unseen = Object.keys(s.fields ?? {}).some((k) => !SHOWN.has(k)); // an error on something this form has no field for: never fail silently
  const form = useRef<HTMLFormElement>(null);
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const keys = Object.keys(s.fields ?? {});
    if (keys.length) setStep(Math.min(...keys.map((k) => STEP_OF[k] ?? 2)));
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
      <ol className="au-steps" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
        {STEPS.map((t, i) => (
          <li key={t} data-state={i < step ? "done" : i === step ? "now" : "next"} aria-current={i === step ? "step" : undefined}>
            <span>{i < step ? <Icon id="check" size={14} /> : i + 1}</span><em>{t}</em>
          </li>
        ))}
      </ol>
      <form ref={form} className="s-form" action={action} noValidate onChange={(e) => clear((e.target as unknown as HTMLInputElement).name)()}
        onSubmit={(e) => { if (step < 2) { e.preventDefault(); check(step); } else keepValues(action)(e); }}>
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
          <span className="au-ic" aria-hidden="true"><Icon id="wallet" size={22} /></span>
          <h1>Bank account</h1>
          <p>Your sales money is paid here after courier COD is settled.</p>
          <BankFields prefix="sp" v={v} errs={f} />
          {nav(1)}
        </div>

        <div className="au-step" hidden={step !== 2}>
          <span className="au-ic" aria-hidden="true"><Icon id="user" size={22} /></span>
          <h1>Owner and sign-in</h1>
          <p>Next you confirm your email and upload your business documents. We email you when you are approved.</p>
          <F id="sp-name" name="fullName" label="Owner's full name" autoComplete="name" defaultValue={v.fullName} err={f.fullName} />
          <div className="au-two">
            <F id="sp-phone" name="phone" label="Mobile number" inputMode="tel" autoComplete="tel" placeholder="07X XXX XXXX" defaultValue={v.phone} err={f.phone} />
            <F id="sp-email" name="email" type="email" label="Email" autoComplete="email" placeholder="you@business.lk" defaultValue={v.email} err={f.email} />
          </div>
          <div className="s-field"><label htmlFor="sp-pw">Password</label><PasswordInput meter id="sp-pw" name="password" autoComplete="new-password" aria-invalid={!!f.password} />{f.password ? <span className="s-field__err" role="alert">{f.password}</span> : <span className="s-field__hint">Any password you like. A longer one is harder to guess.</span>}</div>
          <AgreementReader slugs={["supplier-agreement", "terms", "privacy"]} />
          <div className="au-agree" data-on={agreed}>
            <input id="sp-agree" type="checkbox" name="acceptTerms" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} aria-invalid={!!f.acceptTerms} />
            <span><label htmlFor="sp-agree">I confirm these details are correct, and I have read and agree to the</label> <AgreementLink slug="supplier-agreement" onAgree={() => setAgreed(true)} />, <AgreementLink slug="terms" onAgree={() => setAgreed(true)} /> and <AgreementLink slug="privacy" onAgree={() => setAgreed(true)} />.</span>
          </div>
          {f.acceptTerms && <p className="s-field__err" role="alert">{f.acceptTerms}</p>}
          {(s.error || unseen) && <p className="s-field__err" role="alert">{s.error ?? "Something went wrong. Please try again."}</p>}
          <div className="au-nav">
            <button className="s-btn s-btn--line" type="button" onClick={() => go(1)}>Back</button>
            <button className="s-btn s-btn--ink" type="submit" disabled={pending} aria-busy={pending}>{pending ? <><span className="si-spin" aria-hidden="true" /> Creating…</> : <>Apply as a supplier <ArrowRight size={16} /></>}</button>
          </div>
        </div>
      </form>
      <p className="s-auth__alt">Already a supplier? <Link href="/signin">Sign in</Link> · Want to sell instead? <Link href="/create-shop">Create a shop</Link></p>
    </div>
  );
}
