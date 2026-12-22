"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { registerSupplierAction } from "@/server/supplier/actions";
import { DISTRICTS } from "@/server/auth/validation";
import type { FormState } from "@/server/auth/actions";
import { ArrowRight, Icon } from "@/components/ui/Icons";
import PasswordInput from "./PasswordInput";
import { BankFields } from "./AuthForms";

const F = ({ id, name, label, err, hint, ...rest }: { id: string; name: string; label: React.ReactNode; err?: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) => (
  <div className="s-field">
    <label htmlFor={id}>{label}</label>
    <input id={id} name={name} aria-invalid={!!err} {...rest} />
    {err ? <span className="s-field__err" role="alert">{err}</span> : hint ? <span className="s-field__hint">{hint}</span> : null}
  </div>
);

export default function SupplierSignup() {
  const [s, action, pending] = useActionState(registerSupplierAction, {} as FormState);
  const f = s.fields ?? {}, v = s.values ?? {};
  const [ship, setShip] = useState(v.fulfilment ?? "");
  const [same, setSame] = useState(false);
  return (
    <div className="s-auth__box">
      <span className="au-ic" aria-hidden="true"><Icon id="box" size={22} /></span>
      <h1>Become a supplier</h1>
      <p>Sell your products through resellers across Sri Lanka. We review every supplier before products go live.</p>
      <ol className="au-how" aria-label="How it works"><li>Apply</li><li>Confirm email</li><li>Upload documents</li><li>Get approved</li></ol>
      <form className="s-form" action={action} noValidate>
        <h2 className="au-sec"><span>1</span> Your business</h2>
        <F id="sp-biz" name="businessName" label="Business name" autoComplete="organization" defaultValue={v.businessName} err={f.businessName} />
        <F id="sp-legal" name="legalName" label={<>Registered name <span style={{ fontWeight: 400, color: "var(--muted)" }}>(if different)</span></>} defaultValue={v.legalName} err={f.legalName} />
        <F id="sp-reg" name="registrationNo" label={<>Business registration number <span style={{ fontWeight: 400, color: "var(--muted)" }}>(optional now)</span></>} defaultValue={v.registrationNo} err={f.registrationNo} />
        <div className="s-field">
          <label htmlFor="sp-district">District</label>
          <select id="sp-district" name="district" defaultValue={v.district ?? ""} aria-invalid={!!f.district}>
            <option value="">Choose…</option>
            {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
          </select>
          {f.district && <span className="s-field__err" role="alert">{f.district}</span>}
        </div>
        <F id="sp-addr" name="address" label="Business address" autoComplete="street-address" defaultValue={v.address} err={f.address} />

        <h2 className="au-sec"><span>2</span> Warehouse and delivery</h2>
        <fieldset className="au-cards" aria-invalid={!!f.fulfilment}>
          <legend>How will orders reach customers?</legend>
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

        <h2 className="au-sec"><span>3</span> Bank account</h2>
        <p className="au-sub">Your sales money is paid here after courier COD is settled.</p>
        <BankFields prefix="sp" v={v} errs={f} />

        <h2 className="au-sec"><span>4</span> Owner and sign-in</h2>
        <F id="sp-name" name="fullName" label="Owner's full name" autoComplete="name" defaultValue={v.fullName} err={f.fullName} />
        <F id="sp-email" name="email" type="email" label="Email" autoComplete="email" defaultValue={v.email} err={f.email} hint="We send a link to confirm it." />
        <F id="sp-phone" name="phone" label="Mobile number" inputMode="tel" autoComplete="tel" placeholder="07X XXX XXXX" defaultValue={v.phone} err={f.phone} />
        <div className="s-field"><label htmlFor="sp-pw">Password</label><PasswordInput meter id="sp-pw" name="password" autoComplete="new-password" aria-invalid={!!f.password} />{f.password ? <span className="s-field__err" role="alert">{f.password}</span> : <span className="s-field__hint">At least 10 characters, with a number or symbol.</span>}</div>
        <label className="s-check">
          <input type="checkbox" name="acceptTerms" aria-invalid={!!f.acceptTerms} />
          <span>I have read and agree to the <b>Gloma Online Supplier Agreement</b> and privacy notice, and I confirm these details are correct. <em style={{ color: "var(--muted)" }}>(Draft: the final agreement is being prepared.)</em></span>
        </label>
        {f.acceptTerms && <p className="s-field__err" role="alert">{f.acceptTerms}</p>}
        {s.error && <p className="s-field__err" role="alert">{s.error}</p>}
        <button className="s-btn s-btn--ink s-btn--block" type="submit" disabled={pending} aria-busy={pending}>{pending ? <><span className="si-spin" aria-hidden="true" /> Creating…</> : <>Apply as a supplier <ArrowRight size={16} /></>}</button>
      </form>
      <p className="s-auth__alt">Already a supplier? <Link href="/signin">Sign in</Link> · Want to sell instead? <Link href="/create-shop">Create a shop</Link></p>
    </div>
  );
}
