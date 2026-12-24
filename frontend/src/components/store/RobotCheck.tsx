"use client";

import { useEffect, useRef, useState } from "react";

type Turnstile = { render: (el: HTMLElement, o: Record<string, unknown>) => string; reset: (id: string) => void; remove: (id: string) => void };
declare global { interface Window { turnstile?: Turnstile } }

const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<void> | null = null;
const load = () => (loading ??= new Promise<void>((done, fail) => {
  if (window.turnstile) return done();
  const s = document.createElement("script");
  s.src = SRC; s.async = true;
  s.onload = () => done();
  s.onerror = () => { loading = null; s.remove(); fail(new Error("blocked")); };
  document.head.append(s);
}));

/** The "I am not a robot" box. It adds its own hidden field to the form around it. `attempt` changes after each try: a tick works once.
 *  `onReady` says whether there is a fresh tick to send. */
export default function RobotCheck({ siteKey, attempt, onReady }: { siteKey: string; attempt: unknown; onReady: (ready: boolean) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const id = useRef<string | null>(null);
  const first = useRef(attempt);
  const [bad, setBad] = useState(false);

  useEffect(() => {
    let gone = false;
    load().then(() => {
      if (gone || !box.current || !window.turnstile) return;
      id.current = window.turnstile.render(box.current, {
        sitekey: siteKey, theme: "light", size: "flexible", action: "signin",
        callback: () => { setBad(false); onReady(true); }, "expired-callback": () => onReady(false), "error-callback": () => { setBad(true); onReady(false); },
      });
    }).catch(() => { if (!gone) setBad(true); });
    return () => { gone = true; if (id.current) window.turnstile?.remove(id.current); id.current = null; };
  }, [siteKey, onReady]);

  useEffect(() => {
    if (attempt === first.current) return;
    first.current = attempt;
    onReady(false);
    if (id.current) window.turnstile?.reset(id.current);
  }, [attempt, onReady]);

  return (
    <div className="si-robot">
      <div ref={box} />
      {bad && <p className="s-field__err" role="alert">The robot check could not load. Check your internet, turn off any ad blocker, then load this page again.</p>}
    </div>
  );
}
