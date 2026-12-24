"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icons";
import { useConfirm } from "@/components/ui/Confirm";
import { emailPeopleAction } from "@/server/admin/actions";
import { intlPhone, MESSAGE_BATCH, MESSAGE_MAX, messageBody, SIGN_IN_SUBJECT, SIGN_IN_TEXT, SUBJECT_MAX, type Person } from "@/lib/people-message";

const SHOW = ["All", "Suppliers", "Resellers"] as const;

/**
 * Staff choose suppliers and resellers, write once, and send: by email to everyone chosen, or to phones one person at a time,
 * because WhatsApp and SMS open in the staff member's own app with the text already written.
 */
export default function MessagePeople({ people, site }: { people: Person[]; site: string }) {
  const { ask, dialog } = useConfirm();
  const [show, setShow] = useState<(typeof SHOW)[number]>("All");
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Set<string>>(() => new Set(people.filter((p) => p.approved).map((p) => p.id)));
  const [by, setBy] = useState<"email" | "phone">("email");
  const [subject, setSubject] = useState(SIGN_IN_SUBJECT);
  const [text, setText] = useState(SIGN_IN_TEXT);
  const [link, setLink] = useState(true);
  const [state, setState] = useState<Record<string, "sent" | "failed" | "opened">>({});
  const [busy, setBusy] = useState<{ done: number; of: number } | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: React.ReactNode } | null>(null);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return people.filter((p) => (show === "All" || p.kinds.includes(show === "Suppliers" ? "Supplier" : "Reseller"))
      && (!s || [p.name, p.email, p.phone ?? "", p.place ?? ""].some((x) => x.toLowerCase().includes(s))));
  }, [people, show, q]);
  const chosen = people.filter((p) => picked.has(p.id));
  const allOn = list.length > 0 && list.every((p) => picked.has(p.id));
  const toggle = (ids: string[], on: boolean) => setPicked((o) => { const n = new Set(o); for (const i of ids) if (on) n.add(i); else n.delete(i); return n; });
  // A changed message is a new one: the "Sent" marks belong to the old text.
  const edit = (fn: () => void) => { fn(); setState({}); setNote(null); };
  const ready = !!text.trim() && (by === "phone" || !!subject.trim());

  const send = async () => {
    const todo = chosen.filter((p) => state[p.id] !== "sent").map((p) => p.id);
    if (!todo.length || !(await ask({ text: `Send this email to ${todo.length} people now?`, yes: "Yes, send" }))) return;
    setNote(null); setBusy({ done: 0, of: todo.length });
    let sent = 0, failed = 0, stop: string | null = null;
    for (let i = 0; i < todo.length && !stop; i += MESSAGE_BATCH) {
      try {
        const r = await emailPeopleAction({ ids: todo.slice(i, i + MESSAGE_BATCH), subject, message: text, link });
        sent += r.sent.length; failed += r.failed.length;
        setState((o) => ({ ...o, ...Object.fromEntries([...r.sent.map((id) => [id, "sent"]), ...r.failed.map((id) => [id, "failed"])]) }));
        if (r.error) stop = r.error; else if (r.full) stop = "Today's email limit is reached. Send to the rest tomorrow.";
      } catch { stop = "The connection was lost. Check who is marked as sent, then try again."; }
      setBusy({ done: Math.min(i + MESSAGE_BATCH, todo.length), of: todo.length });
    }
    setBusy(null);
    setNote({ ok: !stop && !failed, text: <>{sent > 0 && <span>{`Emailed ${sent} people.`} </span>}{failed > 0 && <span>{`${failed} emails could not be sent. Press send to try those again.`} </span>}{stop && <span>{stop}</span>}</> });
  };
  const left = chosen.filter((p) => state[p.id] !== "sent").length;

  return (
    <div className="mp">
      {dialog}
      <section className="p-card mp-who" aria-label="Who gets it">
        <h2>Who gets it</h2>
        <div className="mp-seg" role="group" aria-label="Show">
          {SHOW.map((s) => <button key={s} type="button" aria-pressed={show === s} onClick={() => setShow(s)}>{s}</button>)}
        </div>
        <label className="gx-search"><Icon id="search" size={18} /><span className="sr-only">Search people</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, shop or phone" /></label>
        <label className="mp-all"><input type="checkbox" checked={allOn} disabled={!!busy || !list.length} onChange={(e) => toggle(list.map((p) => p.id), e.target.checked)} /><span>Select all</span><small>{`${chosen.length} chosen`}</small></label>
        <ul className="mp-list">
          {list.map((p) => (
            <li key={p.id}>
              <label>
                <input type="checkbox" checked={picked.has(p.id)} disabled={!!busy} onChange={(e) => toggle([p.id], e.target.checked)} />
                <span className="mp-p"><b translate="no">{p.name}</b><small translate="no">{p.place ?? p.email}</small></span>
                <span className="mp-tags">
                  {state[p.id] === "sent" ? <em data-t="ok">Sent</em> : state[p.id] === "failed" ? <em data-t="bad">Not sent</em> : !p.approved ? <em data-t="warn">Awaiting approval</em> : !p.signedIn ? <em>Never signed in</em> : null}
                </span>
              </label>
            </li>
          ))}
          {!list.length && <li className="mp-none">No one matches.</li>}
        </ul>
      </section>

      <section className="p-card mp-msg" aria-label="Your message">
        <h2>Your message</h2>
        <div className="mp-seg" role="group" aria-label="Send by">
          <button type="button" aria-pressed={by === "email"} disabled={!!busy} onClick={() => setBy("email")}><Icon id="mail" size={17} /> Email</button>
          <button type="button" aria-pressed={by === "phone"} disabled={!!busy} onClick={() => setBy("phone")}><Icon id="phone" size={17} /> Phone</button>
        </div>
        <div className="p-form">
          {by === "email" && <div className="s-field"><label htmlFor="mp-s">Title</label><input id="mp-s" value={subject} maxLength={SUBJECT_MAX} disabled={!!busy} onChange={(e) => edit(() => setSubject(e.target.value))} /></div>}
          <div className="s-field"><label htmlFor="mp-t">Message</label><textarea id="mp-t" rows={5} value={text} maxLength={MESSAGE_MAX} disabled={!!busy} onChange={(e) => edit(() => setText(e.target.value))} /><span className="s-field__hint">Their name is added at the start.</span></div>
          <label className="s-check"><input type="checkbox" checked={link} disabled={!!busy} onChange={(e) => edit(() => setLink(e.target.checked))} /><span>Add the sign-in link</span></label>
          <details className="mp-see"><summary>See the full message</summary><pre translate="no">{messageBody(chosen[0] ?? { name: "Nimal Perera", approved: true }, text, link, site)}</pre></details>
          {by === "email" ? (
            <>
              <button type="button" className="p-btn mp-send" disabled={!!busy || !left || !ready} onClick={send}>
                {busy ? <><span className="si-spin" aria-hidden="true" /> <span>{`Sending ${busy.done} of ${busy.of}…`}</span></> : <><Icon id="mail" size={18} /> <span>{`Send email to ${left} people`}</span></>}
              </button>
              {note && <p className={note.ok ? "s-ok" : "s-field__err"} role={note.ok ? "status" : "alert"}>{note.text}</p>}
            </>
          ) : (
            <>
              <p className="s-field__hint">Tap a button to open your WhatsApp or SMS with the message written. You press send there, one person at a time.</p>
              <ul className="mp-ph">
                {chosen.map((p) => {
                  const n = intlPhone(p.phone), body = encodeURIComponent(messageBody(p, text, link, site));
                  const opened = () => setState((o) => ({ ...o, [p.id]: "opened" }));
                  return (
                    <li key={p.id} data-on={state[p.id] === "opened" || undefined}>
                      <span className="mp-p"><b translate="no">{p.name}</b><small className="mono">{p.phone ?? "No phone number"}</small></span>
                      {state[p.id] === "opened" && <Icon id="check" size={18} />}
                      {n && ready && <span className="mp-go">
                        <a className="p-btn p-btn--sm mp-wa" href={`https://wa.me/${n}?text=${body}`} target="_blank" rel="noopener noreferrer" onClick={opened}>WhatsApp</a>
                        <a className="p-btn p-btn--line p-btn--sm" href={`sms:+${n}?&body=${body}`} onClick={opened}>SMS</a>
                      </span>}
                    </li>
                  );
                })}
                {!chosen.length && <li className="mp-none">Choose who gets it first.</li>}
              </ul>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
