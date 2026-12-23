"use client";

import { useEffect, useRef, useState } from "react";
import { ActionForm, FieldError, useFormResult } from "@/components/admin/ActionForm";
import { Icon } from "@/components/ui/Icons";
import { CUSTOMER_TOPICS, HELP_TOPICS } from "@/server/support/topics";
import { customerHelpAction, sendHelpAction } from "@/server/support/actions";

const TOPIC_ICON: Record<string, string> = { "Orders and delivery": "truck", "Payments and payouts": "wallet", "Products and stock": "box", "My account": "user", "Something else": "help", "Wrong or damaged item": "box", "Returns and refunds": "undo" };
type Area = "seller" | "supplier" | "customer";
const MAX = 4000;

/** After sending: a clear confirmation in place of the form, with the reference number. */
function Sent({ onAgain }: { onAgain: () => void }) {
  const s = useFormResult();
  const box = useRef<HTMLDivElement>(null);
  const sent = !!s.done && !s.error;
  useEffect(() => { if (sent) box.current?.scrollIntoView({ block: "center" }); }, [sent]); // the long form is gone: show the answer, not the footer
  if (!sent) return null;
  return (
    <div className="hp-sent" role="status" ref={box}>
      <span className="hp-sent__ic" aria-hidden="true"><Icon id="check" size={26} /></span>
      <h2>Message sent</h2>
      <p><span>Your reference is <b>{s.values?.ref}</b>.</span> {s.values?.email ? <span>We&apos;ll reply to {s.values.email}.</span> : <span>We&apos;ll call or message you on {s.values?.phone}.</span>}</p>
      <p className="hp-sent__small">{s.values?.email ? "A copy is in your inbox too. Our team usually replies within one working day." : "Keep the reference. Our team usually replies within one working day."}</p>
      <button type="button" className="p-btn p-btn--line" onClick={onAgain}>Send another message</button>
    </div>
  );
}

function Fields({ area, order }: { area: Area; order?: string }) {
  const buyer = area === "customer";
  const s = useFormResult();
  const [topic, setTopic] = useState(s.values?.topic ?? "");
  const [len, setLen] = useState(0);
  if (s.done && !s.error) return null;
  return (
    <>
      <input type="hidden" name="area" value={area} />
      <section className="dt-card">
        <h2><Icon id="help" size={18} /> What is it about?</h2>
        <fieldset className="au-cards hp-topics">
          <legend className="sr-only">Topic</legend>
          {(buyer ? CUSTOMER_TOPICS : HELP_TOPICS).map((t) => (
            <label key={t} data-on={topic === t}>
              <input type="radio" name="topic" value={t} checked={topic === t} onChange={() => setTopic(t)} />
              <Icon id={TOPIC_ICON[t]} size={20} /><b>{t}</b>
            </label>
          ))}
          <FieldError name="topic" />
        </fieldset>
      </section>
      <section className="dt-card">
        <h2><Icon id="mail" size={18} /> Your message</h2>
        {!buyer && <div className="s-field">
          <label htmlFor="hp-subject">Title</label>
          <input id="hp-subject" name="subject" maxLength={120} placeholder="For example: Parcel not picked up" defaultValue={s.values?.subject} />
          <FieldError name="subject" />
        </div>}
        <div className="s-field">
          <label htmlFor="hp-msg">Tell us what happened</label>
          <textarea id="hp-msg" name="message" rows={6} maxLength={MAX} defaultValue={s.values?.message} onChange={(e) => setLen(e.target.value.length)}
            placeholder={buyer ? "For example: the parcel has not come, or the wrong colour was sent." : "What were you trying to do, and what went wrong?"} />
          <span className="s-field__hint hp-count" aria-live="polite">{len > MAX - 400 ? `${MAX - len} characters left` : "\u00a0"}</span>
          <FieldError name="message" />
        </div>
        <div className="dt-two">
          <div className="s-field">
            <label htmlFor="hp-order">Order number <small>(optional)</small></label>
            <input id="hp-order" name="orderRef" maxLength={40} placeholder="ST-…" defaultValue={s.values?.orderRef ?? order} />
          </div>
          {!buyer && <div className="s-field">
            <label htmlFor="hp-phone">Phone to call you <small>(optional)</small></label>
            <input id="hp-phone" name="phone" type="tel" inputMode="tel" maxLength={20} autoComplete="tel" placeholder="07X XXX XXXX" defaultValue={s.values?.phone} />
            <FieldError name="phone" />
          </div>}
        </div>
      </section>
      {buyer && (
        <section className="dt-card">
          <h2><Icon id="user" size={18} /> How do we reach you?</h2>
          <div className="dt-two">
            <div className="s-field">
              <label htmlFor="hp-name">Your name</label>
              <input id="hp-name" name="name" maxLength={100} autoComplete="name" defaultValue={s.values?.name} />
              <FieldError name="name" />
            </div>
            <div className="s-field">
              <label htmlFor="hp-tel">Mobile number</label>
              <input id="hp-tel" name="phone" type="tel" inputMode="tel" maxLength={20} autoComplete="tel" placeholder="07X XXX XXXX" defaultValue={s.values?.phone} />
              <FieldError name="phone" />
            </div>
          </div>
          <div className="s-field">
            <label htmlFor="hp-email">Email <small>(optional)</small></label>
            <input id="hp-email" name="email" type="email" maxLength={254} autoComplete="email" defaultValue={s.values?.email} />
            <FieldError name="email" />
          </div>
          <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: "-9999px", width: 1, height: 1 }} />
        </section>
      )}
      <div className="dt-save"><button className="p-btn hp-send" type="submit"><Icon id="mail" size={18} /> Send message</button></div>
    </>
  );
}

export default function HelpForm({ area, email, inbox, order }: { area: Area; email?: string; inbox: string | null; order?: string }) {
  const [round, setRound] = useState(0);
  return (
    <div className="hp">
      <aside className="hp-side">
        <div className="hp-card">
          <span className="hp-card__ic" aria-hidden="true"><Icon id={email ? "mail" : "phone"} size={22} /></span>
          {email ? <div>
            <b>We reply by email</b>
            <p>Answers go to <strong>{email}</strong>, usually within one working day.</p>
          </div> : <div>
            <b>We call or message you back</b>
            <p>Usually within one working day. You don&apos;t need an account.</p>
          </div>}
        </div>
        {inbox && (
          <a className="hp-card hp-card--link" href={`mailto:${inbox}`}>
            <span className="hp-card__ic" aria-hidden="true"><Icon id="link" size={20} /></span>
            <div><b>Prefer your own email app?</b><p>Write to <strong>{inbox}</strong></p></div>
          </a>
        )}
        <ul className="hp-tips">
          <li><Icon id="check" size={16} /> Add the order number if it is about an order.</li>
          <li><Icon id="check" size={16} /> Never send your password or full bank details.</li>
        </ul>
      </aside>
      <ActionForm key={round} action={area === "customer" ? customerHelpAction : sendHelpAction} className="p-form dt-form hp-form">
        <Fields area={area} order={order} />
        <Sent onAgain={() => setRound((r) => r + 1)} />
      </ActionForm>
    </div>
  );
}
