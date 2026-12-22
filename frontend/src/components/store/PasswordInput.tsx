"use client";

import { useState } from "react";

/** How strong a new password looks, 0–4, from length and the kinds of characters in it. A guide only; the server decides. */
function strength(p: string) {
  if (!p) return 0;
  let s = p.length >= 10 ? 1 : 0;
  if (p.length >= 14) s++;
  if (/\d/.test(p) && /[A-Za-z]/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p) || (/[a-z]/.test(p) && /[A-Z]/.test(p))) s++;
  return Math.min(4, Math.max(p.length >= 6 ? 1 : 0, s));
}
const WORD = ["", "Weak", "Okay", "Good", "Strong"];

/** A password field with Show/Hide, a Caps Lock warning and (for new passwords) a strength bar. */
export default function PasswordInput({ meter = false, onChange, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { meter?: boolean }) {
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const [val, setVal] = useState(String(props.value ?? props.defaultValue ?? ""));
  const n = strength(String(props.value ?? val));
  const key = (e: React.KeyboardEvent<HTMLInputElement>) => setCaps(e.getModifierState?.("CapsLock") ?? false);
  return (
    <>
      <div className="au-pw">
        <input {...props} type={show ? "text" : "password"} onKeyDown={key} onKeyUp={key} onChange={(e) => { setVal(e.target.value); onChange?.(e); }} />
        <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}>{show ? "Hide" : "Show"}</button>
      </div>
      {meter && (props.value ?? val) !== "" && (
        <div className="au-meter" data-n={n} aria-live="polite"><span><i /><i /><i /><i /></span><small>{WORD[n]}</small></div>
      )}
      {caps && <span className="si-caps">Caps Lock is on</span>}
    </>
  );
}
