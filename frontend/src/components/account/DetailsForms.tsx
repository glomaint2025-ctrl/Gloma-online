"use client";

import Link from "next/link";
import { useState } from "react";
import { ActionForm, FieldError, useFormResult } from "@/components/admin/ActionForm";
import { Icon } from "@/components/ui/Icons";
import { DISTRICTS, SELL_CHANNELS } from "@/server/auth/validation";
import { updateSellerDetailsAction } from "@/server/auth/actions";
import { updateSupplierDetailsAction } from "@/server/supplier/actions";

const CHANNEL_ICON: Record<string, string> = { Facebook: "facebook", WhatsApp: "phone", TikTok: "sparkle", Instagram: "camera", Website: "globe", OnlineXco: "store" };

function Input({ id, name, label, val, hint, ...rest }: { id: string; name: string; label: React.ReactNode; val?: string | null; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="s-field">
      <label htmlFor={id}>{label}</label>
      <input id={id} name={name} defaultValue={val ?? ""} {...rest} />
      <FieldError name={name} />
      {hint && <span className="s-field__hint">{hint}</span>}
    </div>
  );
}
function District({ id, name, value, label }: { id: string; name: string; value?: string | null; label: string }) {
  return (
    <div className="s-field">
      <label htmlFor={id}>{label}</label>
      <select id={id} name={name} defaultValue={value ?? ""}>
        <option value="">Choose…</option>
        {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
      </select>
      <FieldError name={name} />
    </div>
  );
}
function Save({ label = "Save changes" }: { label?: string }) {
  return <div className="dt-save"><button className="p-btn" type="submit">{label}</button></div>;
}
const ChannelsError = () => { const s = useFormResult(); return s.fields?.sellChannels ? <span className="s-field__err" role="alert">{s.fields.sellChannels}</span> : null; };

export function SellerDetailsForm({ initial }: { initial: { nic: string; address: string; district: string; sellChannels: string[] } }) {
  const [ch, setCh] = useState(initial.sellChannels);
  return (
    <ActionForm action={updateSellerDetailsAction} success="Saved." className="p-form dt-form">
      <section className="dt-card">
        <h2><Icon id="user" size={18} /> About you</h2>
        <div className="dt-two">
          <Input id="sd-nic" name="nic" label="NIC number" val={initial.nic} autoComplete="off" />
          <District id="sd-district" name="district" value={initial.district} label="District" />
        </div>
        <Input id="sd-addr" name="address" label="Address" val={initial.address} autoComplete="street-address" />
      </section>
      <section className="dt-card">
        <h2><Icon id="share" size={18} /> Where you sell</h2>
        <fieldset className="au-chips">
          <legend className="sr-only">Where you sell</legend>
          <div>
            {SELL_CHANNELS.map((c) => (
              <label key={c} data-on={ch.includes(c)}>
                <input type="checkbox" name="sellChannels" value={c} checked={ch.includes(c)} onChange={() => setCh((o) => (o.includes(c) ? o.filter((x) => x !== c) : [...o, c]))} />
                <Icon id={CHANNEL_ICON[c]} size={16} />{c}
              </label>
            ))}
          </div>
          <ChannelsError />
        </fieldset>
      </section>
      <section className="dt-card dt-link">
        <h2><Icon id="wallet" size={18} /> Bank account</h2>
        <p>Your bank account is kept with your earnings.</p>
        <Link className="p-btn p-btn--line" href="/seller/payouts">Change bank account</Link>
      </section>
      <Save />
    </ActionForm>
  );
}

export function SupplierDetailsForm({ orgId, locked, initial }: {
  orgId: string; locked: boolean;
  initial: { businessName: string; legalName: string | null; registrationNo: string | null; district: string | null; address: string | null; fulfilment: string | null; warehouseAddress: string | null; warehouseDistrict: string | null };
}) {
  const [ship, setShip] = useState(initial.fulfilment ?? "");
  const [same, setSame] = useState(!!initial.warehouseAddress && initial.warehouseAddress === initial.address && initial.warehouseDistrict === initial.district);
  if (locked) return <div className="dt-card"><p>Your details can't be changed while Gloma Online is reviewing your application. You can change them once the review is done.</p></div>;
  return (
    <ActionForm action={updateSupplierDetailsAction} success="Saved." className="p-form dt-form">
      <input type="hidden" name="organizationId" value={orgId} />
      <section className="dt-card">
        <h2><Icon id="store" size={18} /> Business</h2>
        <Input id="bd-name" name="businessName" label="Business name" val={initial.businessName} autoComplete="organization" />
        <div className="dt-two">
          <Input id="bd-legal" name="legalName" label="Registered name" val={initial.legalName} />
          <Input id="bd-reg" name="registrationNo" label="Registration number" val={initial.registrationNo} />
        </div>
        <div className="dt-two">
          <District id="bd-district" name="district" value={initial.district} label="District" />
          <Input id="bd-addr" name="address" label="Business address" val={initial.address} autoComplete="street-address" />
        </div>
      </section>
      <section className="dt-card">
        <h2><Icon id="truck" size={18} /> Warehouse and delivery</h2>
        <fieldset className="au-cards">
          <legend>How orders reach customers</legend>
          <label data-on={ship === "supplier_direct"}>
            <input type="radio" name="fulfilment" value="supplier_direct" checked={ship === "supplier_direct"} onChange={() => setShip("supplier_direct")} />
            <Icon id="truck" size={20} /><b>I ship from my warehouse</b><small>You pack each order and hand it to the courier.</small>
          </label>
          <label data-on={ship === "gloma_fulfilment"}>
            <input type="radio" name="fulfilment" value="gloma_fulfilment" checked={ship === "gloma_fulfilment"} onChange={() => setShip("gloma_fulfilment")} />
            <Icon id="box" size={20} /><b>Store at Gloma warehouse</b><small>Gloma Online packs and delivers every order.</small>
          </label>
          <FieldError name="fulfilment" />
        </fieldset>
        {ship === "supplier_direct" && (
          <div className="au-reveal">
            <label className="s-check"><input type="checkbox" name="sameAddress" checked={same} onChange={(e) => setSame(e.target.checked)} /><span>My warehouse is at my business address</span></label>
            {!same && (
              <div className="dt-two">
                <Input id="bd-wh" name="warehouseAddress" label="Warehouse address" val={initial.warehouseAddress} hint="Couriers pick up orders from here." />
                <District id="bd-whd" name="warehouseDistrict" value={initial.warehouseDistrict} label="Warehouse district" />
              </div>
            )}
          </div>
        )}
      </section>
      <section className="dt-card dt-link">
        <h2><Icon id="wallet" size={18} /> Bank account</h2>
        <p>Your sales money is paid here. Change it with your payments.</p>
        <Link className="p-btn p-btn--line" href="/supplier/payments">Change bank account</Link>
      </section>
      <Save />
    </ActionForm>
  );
}
