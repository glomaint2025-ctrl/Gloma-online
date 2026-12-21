"use client";

import { useActionState, useState } from "react";
import { Icon } from "@/components/ui/Icons";
import { trackLookupAction } from "@/server/logistics/actions";

/** "st7kq2m9xa" → "ST-7KQ2M9XA". Finds the number inside a pasted message too. */
function reference(text: string) {
  const up = text.toUpperCase();
  const inside = up.match(/\bST-?([0-9A-Z]{8})\b/);
  if (inside) return `ST-${inside[1]}`;
  const t = up.replace(/[^0-9A-Z]/g, "");
  if (t === "" || t === "S" || t === "ST") return t;
  return `ST-${(t.startsWith("ST") ? t.slice(2) : t).slice(0, 8)}`;
}
const refOk = (v: string) => /^ST-[0-9A-Z]{8}$/.test(v.trim().toUpperCase());
const phoneOk = (v: string) => /^0\d{9}$/.test(v.replace(/\D/g, "").replace(/^94(?=\d{9}$)/, "0"));

/** Order number + phone: on a match the server sends the customer to their private order page. */
export default function TrackForm() {
  const [state, run, pending] = useActionState(trackLookupAction, {});
  const [ref, setRef] = useState("");
  const [phone, setPhone] = useState("");
  const f = state.fields ?? {};
  return (
    <form action={run} noValidate aria-busy={pending}>
      <div className="s-field">
        <label htmlFor="tr-ref">Order number</label>
        <div className="tk-in" data-ok={refOk(ref)}>
          <Icon id="receipt" size={20} />
          <input id="tr-ref" name="reference" value={ref} placeholder="ST-XXXXXXXX" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={20}
            aria-invalid={!!f.reference} aria-describedby="tr-ref-h"
            onChange={(e) => { const el = e.target; setRef(el.selectionStart === el.value.length ? reference(el.value) : el.value); /* editing in the middle keeps the cursor */ }}
            onPaste={(e) => { const t = e.clipboardData.getData("text"); if (/\bST-?[0-9A-Z]{8}\b/i.test(t)) { e.preventDefault(); setRef(reference(t)); } }} />
          <span className="tk-in__ok" aria-hidden="true"><Icon id="check" size={15} /></span>
        </div>
        {f.reference ? <span className="s-field__err">{f.reference}</span> : <span id="tr-ref-h" className="s-field__hint">It is on your order message. You can paste the whole message here.</span>}
      </div>
      <div className="s-field">
        <label htmlFor="tr-phone">Phone number</label>
        <div className="tk-in" data-ok={phoneOk(phone)}>
          <Icon id="phone" size={20} />
          <input id="tr-phone" name="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="07X XXX XXXX" maxLength={20} aria-invalid={!!f.phone} aria-describedby="tr-phone-h" />
          <span className="tk-in__ok" aria-hidden="true"><Icon id="check" size={15} /></span>
        </div>
        {f.phone ? <span className="s-field__err">{f.phone}</span> : <span id="tr-phone-h" className="s-field__hint">The number you gave when ordering.</span>}
      </div>
      {state.error && !pending && <p className="s-note s-note--bad" role="alert"><span>{state.error}</span></p>}
      <button className="s-btn s-btn--ink s-btn--block tk-go" type="submit" disabled={pending}>{pending ? <><span className="tk-spin" aria-hidden="true" /> Looking…</> : <><Icon id="search" size={18} /> Track order</>}</button>
    </form>
  );
}
