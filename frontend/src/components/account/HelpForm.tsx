"use client";

import { useState } from "react";
import { ActionForm, FieldError, useFormResult } from "@/components/admin/ActionForm";
import { Icon } from "@/components/ui/Icons";
import { HELP_TOPICS } from "@/server/support/topics";
import { sendHelpAction } from "@/server/support/actions";

const TOPIC_ICON: Record<string, string> = { "Orders and delivery": "truck", "Payments and payouts": "wallet", "Products and stock": "box", "My account": "user", "Something else": "help" };
const MAX = 4000;

/** After sending: a clear confirmation in place of the form, with the reference number. */
function Sent({ onAgain }: { onAgain: () => void }) {
  const s = useFormResult();
  if (!s.done || s.error) return null;
  return (
    <div className="hp-sent" role="status">
      <span className="hp-sent__ic" aria-hidden="true"><Icon id="check" size={26} /></span>
      <h2>Message sent</h2>
      <p>Your reference is <b>{s.values?.ref}</b>. We&apos;ll reply to {s.values?.email}.</p>
      <p className="hp-sent__small">A copy is in your inbox too. Our team usually replies within one working day.</p>
      <button type="button" className="p-btn p-btn--line" onClick={onAgain}>Send another message</button>
    </div>
  );
}

function Fields({ area }: { area: "seller" | "supplier" }) {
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
          {HELP_TOPICS.map((t) => (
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
        <div className="s-field">
          <label htmlFor="hp-subject">Title</label>
          <input id="hp-subject" name="subject" maxLength={120} placeholder="For example: Parcel not picked up" defaultValue={s.values?.subject} />
          <FieldError name="subject" />
        </div>
        <div className="s-field">
          <label htmlFor="hp-msg">Tell us what happened</label>
          <textarea id="hp-msg" name="message" rows={6} maxLength={MAX} defaultValue={s.values?.message} onChange={(e) => setLen(e.target.value.length)}
            placeholder="What were you trying to do, and what went wrong?" />
          <span className="s-field__hint hp-count" aria-live="polite">{len > MAX - 400 ? `${MAX - len} characters left` : "\u00a0"}</span>
          <FieldError name="message" />
        </div>
        <div className="dt-two">
          <div className="s-field">
            <label htmlFor="hp-order">Order number <small>(optional)</small></label>
            <input id="hp-order" name="orderRef" maxLength={40} placeholder="ST-…" defaultValue={s.values?.orderRef} />
          </div>
          <div className="s-field">
            <label htmlFor="hp-phone">Phone to call you <small>(optional)</small></label>
            <input id="hp-phone" name="phone" type="tel" inputMode="tel" maxLength={20} autoComplete="tel" placeholder="07X XXX XXXX" defaultValue={s.values?.phone} />
            <FieldError name="phone" />
          </div>
        </div>
      </section>
      <div className="dt-save"><button className="p-btn hp-send" type="submit"><Icon id="mail" size={18} /> Send message</button></div>
    </>
  );
}

export default function HelpForm({ area, email, inbox }: { area: "seller" | "supplier"; email: string; inbox: string | null }) {
  const [round, setRound] = useState(0);
  return (
    <div className="hp">
      <aside className="hp-side">
        <div className="hp-card">
          <span className="hp-card__ic" aria-hidden="true"><Icon id="mail" size={22} /></span>
          <div>
            <b>We reply by email</b>
            <p>Answers go to <strong>{email}</strong>, usually within one working day.</p>
          </div>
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
      <ActionForm key={round} action={sendHelpAction} className="p-form dt-form hp-form">
        <Fields area={area} />
        <Sent onAgain={() => setRound((r) => r + 1)} />
      </ActionForm>
    </div>
  );
}
