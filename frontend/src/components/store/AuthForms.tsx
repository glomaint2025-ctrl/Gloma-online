"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import Logo from "@/components/ui/Logo";
import { ArrowRight, Icon } from "@/components/ui/Icons";
import {
  changePasswordAction, forgotPasswordAction, verifyEmailAction, registerSellerAction, resendVerificationAction, resetPasswordAction, signInAction, verifyMfaAction,
  type FormState,
} from "@/server/auth/actions";
import { bankSchema, DISTRICTS, emailSchema, nicSchema, passwordSchema, phoneSchema, SELL_CHANNELS } from "@/server/auth/validation";
import type { AuthScene } from "@/config/site";
import AuthArt from "./AuthArt";
import PasswordInput from "./PasswordInput";
import AgreementLink from "@/components/legal/AgreementLink";
import AgreementReader from "@/components/legal/AgreementReader";

export function AuthShell({ title, points, scene, children }: { title: string; points: string[]; scene?: AuthScene; children: React.ReactNode }) {
  return (
    <div className="s-auth">
      <AuthArt title={title} points={points} scene={scene} />
      <main id="main" className="s-auth__panel">
        <Link href="/" className="si-back" aria-label="Back to Gloma Online" title="Back to Gloma Online"><Icon id="arrowLeft" size={20} /></Link>
        {children}
      </main>
    </div>
  );
}

const empty: FormState = {};

function Field({ id, label, error, hint, children }: { id: string; label: React.ReactNode; error?: string; hint?: React.ReactNode; children: React.ReactElement<React.InputHTMLAttributes<HTMLInputElement>> }) {
  return (
    <div className="s-field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? <span id={`${id}-err`} className="s-field__err" role="alert">{error}</span> : hint ? <span id={`${id}-hint`} className="s-field__hint">{hint}</span> : null}
    </div>
  );
}

const Alert = ({ children, tone = "bad" }: { children: React.ReactNode; tone?: "bad" | "ok" }) => (
  <p className={tone === "ok" ? "s-ok" : "s-field__err"} role={tone === "ok" ? "status" : "alert"}>{children}</p>
);

const Submit = ({ pending, children }: { pending: boolean; children: React.ReactNode }) => (
  <button className="s-btn s-btn--ink s-btn--block" type="submit" disabled={pending} aria-busy={pending}>{pending ? "Please wait…" : children}</button>
);

const GOOGLE = (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z" />
    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.94H1.29v3.1A12 12 0 0 0 12 24Z" />
    <path fill="#FBBC05" d="M5.29 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.29a12 12 0 0 0 0 10.8l4-3.1Z" />
    <path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.6l4 3.1c.94-2.83 3.59-4.94 6.71-4.94Z" />
  </svg>
);

export function SignIn({ next, notice, initialError, googleEnabled }: { next?: string; notice?: string; initialError?: string; googleEnabled?: boolean }) {
  const [state, action, pending] = useActionState(signInAction, empty);
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const [google, setGoogle] = useState(false);
  const f = state.fields ?? {};
  const err = state.error ?? initialError;
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => setCaps(e.getModifierState?.("CapsLock") ?? false);
  return (
    <div className="s-auth__box si">
      <div className="si-card">
        <header className="si-head">
          <span className="si-wave" aria-hidden="true">👋</span>
          <h1>Welcome back</h1>
          <p>Sign in to your Gloma Online account.</p>
        </header>
        {notice && <Alert tone="ok">{notice}</Alert>}
        {googleEnabled && (
          <>
            <a href="/api/auth/google" className="si-google" aria-busy={google} onClick={() => setGoogle(true)}>
              {google ? <span className="si-spin" aria-hidden="true" /> : GOOGLE}
              {google ? "Opening Google…" : "Continue with Google"}
            </a>
            <div className="si-or"><span>or use your email</span></div>
          </>
        )}
        <form className="si-form" action={action} noValidate>
          <input type="hidden" name="next" value={next ?? ""} />
          <div className="s-field">
            <label htmlFor="si-email">Email</label>
            <div className="si-input">
              <Icon id="user" size={18} />
              <input id="si-email" name="email" type="email" autoComplete="username" inputMode="email" placeholder="you@example.com" defaultValue={state.values?.email} aria-invalid={!!f.email} aria-describedby={f.email ? "si-email-err" : undefined} required />
            </div>
            {f.email && <span id="si-email-err" className="s-field__err" role="alert">{f.email}</span>}
          </div>
          <div className="s-field">
            <div className="si-lab"><label htmlFor="si-pw">Password</label><Link href="/forgot-password">Forgot password?</Link></div>
            <div className="si-input">
              <Icon id="shield" size={18} />
              <input id="si-pw" name="password" type={show ? "text" : "password"} autoComplete="current-password" placeholder="Your password" aria-invalid={!!f.password} aria-describedby={f.password ? "si-pw-err" : caps ? "si-caps" : undefined} onKeyUp={onKey} onKeyDown={onKey} required />
              <button type="button" className="si-eye" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}>{show ? "Hide" : "Show"}</button>
            </div>
            {f.password ? <span id="si-pw-err" className="s-field__err" role="alert">{f.password}</span> : caps && <span id="si-caps" className="si-caps">Caps Lock is on</span>}
          </div>
          {err && <Alert>{err}</Alert>}
          {state.code === "unverified" && <p style={{ fontSize: ".88rem" }}><Link href={`/verify-email?email=${encodeURIComponent(state.values?.email ?? "")}`}>Send the confirmation link again</Link></p>}
          <button className="si-submit" type="submit" disabled={pending} aria-busy={pending}>
            {pending ? <><span className="si-spin" aria-hidden="true" /> Signing in…</> : <>Sign in <ArrowRight size={18} /></>}
          </button>
          <p className="si-safe"><Icon id="shield" size={14} /> Secure sign-in. We never share your details.</p>
        </form>
      </div>
      <div className="si-more">
        <Link href="/track" className="si-tile">
          <span className="si-tile__ic"><Icon id="truck" size={20} /></span>
          <span><b>Bought something?</b><small>Track your order. No account needed.</small></span>
          <Icon id="chevron" size={16} />
        </Link>
        <Link href="/create-shop" className="si-tile">
          <span className="si-tile__ic si-tile__ic--gold"><Icon id="store" size={20} /></span>
          <span><b>Want to sell?</b><small>Open a reseller shop for free.</small></span>
          <Icon id="chevron" size={16} />
        </Link>
      </div>
      <p className="si-supplier">Have products to supply? <Link href="/supplier-signup">Become a supplier</Link></p>
    </div>
  );
}

const STEP_OF: Record<string, number> = { fullName: 0, email: 0, phone: 0, nic: 0, password: 0, shopName: 1, handle: 1, district: 1, address: 1, sellChannels: 1, bankName: 2, branchName: 2, accountName: 2, accountNumber: 2, acceptTerms: 3 };
const STEPS = ["You", "Shop", "Bank", "Confirm"] as const;
const CHANNEL_ICON: Record<(typeof SELL_CHANNELS)[number], string> = { Facebook: "facebook", WhatsApp: "phone", TikTok: "sparkle", Instagram: "camera", Website: "globe", OnlineXco: "store" };
const BANKS = ["Bank of Ceylon", "People's Bank", "Commercial Bank", "Hatton National Bank", "Sampath Bank", "Seylan Bank", "National Savings Bank", "Nations Trust Bank", "DFCC Bank", "NDB Bank", "Pan Asia Bank", "Union Bank", "Amana Bank", "Cargills Bank", "HSBC", "Standard Chartered"];

/** Bank details fields, shared by the reseller and supplier sign-ups. */
export function BankFields({ prefix, v, errs, set }: { prefix: string; v?: Record<string, string>; errs: Record<string, string>; set?: (k: "bankName" | "branchName" | "accountName" | "accountNumber") => (e: React.ChangeEvent<HTMLInputElement>) => void }) {
  const ctl = (k: "bankName" | "branchName" | "accountName" | "accountNumber") => (set ? { value: v?.[k] ?? "", onChange: set(k) } : { defaultValue: v?.[k] ?? "" });
  return (
    <>
      <datalist id={`${prefix}-banks`}>{BANKS.map((b) => <option key={b} value={b} />)}</datalist>
      <div className="au-two">
        <Field id={`${prefix}-bank`} label="Bank" error={errs.bankName}><input id={`${prefix}-bank`} name="bankName" list={`${prefix}-banks`} placeholder="e.g. Commercial Bank" {...ctl("bankName")} aria-invalid={!!errs.bankName} /></Field>
        <Field id={`${prefix}-branch`} label="Branch" error={errs.branchName}><input id={`${prefix}-branch`} name="branchName" placeholder="e.g. Kandy" {...ctl("branchName")} aria-invalid={!!errs.branchName} /></Field>
      </div>
      <Field id={`${prefix}-accname`} label="Account holder's name" error={errs.accountName}><input id={`${prefix}-accname`} name="accountName" autoComplete="off" {...ctl("accountName")} aria-invalid={!!errs.accountName} /></Field>
      <Field id={`${prefix}-accno`} label="Account number" error={errs.accountNumber}><input id={`${prefix}-accno`} name="accountNumber" inputMode="numeric" autoComplete="off" {...ctl("accountNumber")} aria-invalid={!!errs.accountNumber} /></Field>
      <p className="au-note"><Icon id="shield" size={14} /> Your account number is stored encrypted. Only Gloma Online finance staff can see it, to pay you.</p>
    </>
  );
}

export function CreateShop() {
  const [state, action, pending] = useActionState(registerSellerAction, empty);
  const [step, setStep] = useState(0);
  const [v, setV] = useState({ fullName: "", email: "", phone: "", nic: "", password: "", shopName: "", district: "", address: "", bankName: "", branchName: "", accountName: "", accountNumber: "" });
  const [channels, setChannels] = useState<string[]>([]);
  const [bankLater, setBankLater] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [local, setLocal] = useState<Record<string, string>>({});
  const errs = { ...(state.fields ?? {}), ...local };
  const top = useRef<HTMLDivElement>(null);

  // A server-side error sends the user back to the step that has the field.
  useEffect(() => {
    const keys = Object.keys(state.fields ?? {});
    if (keys.length) setStep(Math.min(...keys.map((k) => STEP_OF[k] ?? 0)));
    if (state.values) setV((o) => ({ ...o, ...state.values }));
  }, [state]);

  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const val = e.target.value;
    setV((o) => ({ ...o, [k]: val }));
    setLocal((o) => { const n = { ...o }; delete n[k]; return n; });
  };
  const toggle = (c: string) => { setChannels((o) => (o.includes(c) ? o.filter((x) => x !== c) : [...o, c])); setLocal((o) => { const n = { ...o }; delete n.sellChannels; return n; }); };

  const go = (n: number) => { setStep(n); top.current?.scrollIntoView({ block: "start", behavior: "smooth" }); };
  const check = (n: number) => {
    const e: Record<string, string> = {};
    if (n === 0) {
      if (v.fullName.trim().length < 2) e.fullName = "Enter your name.";
      const em = emailSchema.safeParse(v.email); if (!em.success) e.email = em.error.issues[0].message;
      const ph = phoneSchema.safeParse(v.phone); if (!ph.success) e.phone = ph.error.issues[0].message;
      const ni = nicSchema.safeParse(v.nic); if (!ni.success) e.nic = ni.error.issues[0].message;
      const pw = passwordSchema.safeParse(v.password); if (!pw.success) e.password = pw.error.issues[0].message;
    } else if (n === 1) {
      if (v.shopName.trim().length < 3) e.shopName = "Shop names need at least 3 characters.";
      if (!v.district) e.district = "Choose your district.";
      if (v.address.trim().length < 5) e.address = "Enter your address.";
      if (!channels.length) e.sellChannels = "Pick at least one place you will sell.";
    } else if (n === 2 && !bankLater) {
      const b = bankSchema.safeParse(v);
      if (!b.success) for (const i of b.error.issues) e[String(i.path[0])] ??= i.message;
    }
    setLocal(e); if (!Object.keys(e).length) go(n + 1);
  };
  const nav = (n: number, label = "Continue") => (
    <div className="au-nav">
      {n > 0 && <button className="s-btn s-btn--line" type="button" onClick={() => go(n - 1)}>Back</button>}
      <button className="s-btn s-btn--ink" type="button" onClick={() => check(n)}>{label} <ArrowRight size={16} /></button>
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
      <form className="s-form" action={action} noValidate onSubmit={(e) => { if (step < 3) { e.preventDefault(); check(step); } }}>
        <div className="au-step" hidden={step !== 0}>
          <span className="au-ic" aria-hidden="true"><Icon id="user" size={22} /></span>
          <h1>Create your own shop</h1>
          <p>No stock to buy. Pick products, share them, and earn from each sale.</p>
          <Field id="cs-name" label="Your full name" error={errs.fullName} hint="As on your NIC."><input id="cs-name" name="fullName" autoComplete="name" value={v.fullName} onChange={set("fullName")} aria-invalid={!!errs.fullName} /></Field>
          <div className="au-two">
            <Field id="cs-phone" label="Mobile number" error={errs.phone}><input id="cs-phone" name="phone" inputMode="tel" autoComplete="tel" placeholder="07X XXX XXXX" value={v.phone} onChange={set("phone")} aria-invalid={!!errs.phone} /></Field>
            <Field id="cs-nic" label="NIC number" error={errs.nic}><input id="cs-nic" name="nic" autoComplete="off" placeholder="200012345678" value={v.nic} onChange={set("nic")} aria-invalid={!!errs.nic} /></Field>
          </div>
          <Field id="cs-email" label="Email" error={errs.email} hint="We send a link to confirm it."><input id="cs-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" value={v.email} onChange={set("email")} aria-invalid={!!errs.email} /></Field>
          <div className="s-field"><label htmlFor="cs-pw">Password</label><PasswordInput meter id="cs-pw" name="password" autoComplete="new-password" value={v.password} onChange={set("password")} aria-invalid={!!errs.password} />{errs.password ? <span className="s-field__err" role="alert">{errs.password}</span> : <span className="s-field__hint">At least 10 characters, with a number or symbol.</span>}</div>
          {nav(0)}
        </div>

        <div className="au-step" hidden={step !== 1}>
          <span className="au-ic" aria-hidden="true"><Icon id="store" size={22} /></span>
          <h1>About your shop</h1>
          <p>Customers see your shop name.</p>
          <Field id="cs-shop" label="Shop name" error={errs.shopName}><input id="cs-shop" name="shopName" value={v.shopName} onChange={set("shopName")} placeholder="e.g. Nadee Online Mart" aria-invalid={!!errs.shopName} /></Field>
          <fieldset className="au-chips" aria-invalid={!!errs.sellChannels}>
            <legend>Where will you sell?</legend>
            <div>
              {SELL_CHANNELS.map((c) => (
                <label key={c} data-on={channels.includes(c)}>
                  <input type="checkbox" name="sellChannels" value={c} checked={channels.includes(c)} onChange={() => toggle(c)} />
                  <Icon id={CHANNEL_ICON[c]} size={16} />{c}
                </label>
              ))}
            </div>
            {errs.sellChannels && <span className="s-field__err" role="alert">{errs.sellChannels}</span>}
          </fieldset>
          <div className="s-field">
            <label htmlFor="cs-district">District</label>
            <select id="cs-district" name="district" value={v.district} onChange={set("district")} aria-invalid={!!errs.district}>
              <option value="">Choose…</option>
              {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
            </select>
            {errs.district && <span className="s-field__err" role="alert">{errs.district}</span>}
          </div>
          <Field id="cs-addr" label="Your address" error={errs.address}><input id="cs-addr" name="address" autoComplete="street-address" placeholder="No, street, city" value={v.address} onChange={set("address")} aria-invalid={!!errs.address} /></Field>
          {nav(1)}
        </div>

        <div className="au-step" hidden={step !== 2}>
          <span className="au-ic" aria-hidden="true"><Icon id="wallet" size={22} /></span>
          <h1>Getting paid</h1>
          <p>Your earnings are paid to this account when you withdraw.</p>
          {bankLater ? (
            <p className="au-later"><Icon id="clock" size={16} /> You can add your bank account later from <b>My shop → Earnings</b>, before your first withdrawal.</p>
          ) : (
            <BankFields prefix="cs" v={v} errs={errs} set={set} />
          )}
          <label className="s-check au-skip">
            <input type="checkbox" checked={bankLater} onChange={(e) => { setBankLater(e.target.checked); setLocal({}); }} />
            <span>I'll add my bank account later</span>
          </label>
          {bankLater && ["bankName", "branchName", "accountName", "accountNumber"].map((k) => <input key={k} type="hidden" name={k} value="" />)}
          {nav(2)}
        </div>

        <div className="au-step" hidden={step !== 3}>
          <span className="au-ic" aria-hidden="true"><Icon id="check" size={22} /></span>
          <h1>Check and create</h1>
          <p>Gloma Online checks new shops before they open. We email you when yours is approved.</p>
          <dl className="s-review">
            <div><dt>Name</dt><dd>{v.fullName}</dd></div>
            <div><dt>Mobile</dt><dd>{v.phone}</dd></div>
            <div><dt>Email</dt><dd>{v.email}</dd></div>
            <div><dt>NIC</dt><dd>{v.nic.toUpperCase()}</dd></div>
            <div><dt>Shop</dt><dd>{v.shopName}</dd></div>
            <div><dt>Sells on</dt><dd>{channels.join(", ")}</dd></div>
            <div><dt>District</dt><dd>{v.district}</dd></div>
            <div><dt>Bank</dt><dd>{bankLater || !v.accountNumber ? "Add later" : `${v.bankName} ••••${v.accountNumber.replace(/\s+/g, "").slice(-4)}`}</dd></div>
          </dl>
          <AgreementReader slugs={["reseller-agreement", "terms", "privacy"]} />
          <div className="au-agree" data-on={agreed}>
            <input id="cs-agree" type="checkbox" name="acceptTerms" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} aria-invalid={!!errs.acceptTerms} />
            <span><label htmlFor="cs-agree">I have read and agree to the</label> <AgreementLink slug="reseller-agreement" onAgree={() => setAgreed(true)} />, <AgreementLink slug="terms" onAgree={() => setAgreed(true)} /> and <AgreementLink slug="privacy" onAgree={() => setAgreed(true)} />.</span>
          </div>
          {errs.acceptTerms && <Alert>{errs.acceptTerms}</Alert>}
          {state.error && <Alert>{state.error}</Alert>}
          <div className="au-nav">
            <button className="s-btn s-btn--line" type="button" onClick={() => go(2)}>Back</button>
            <button className="s-btn s-btn--ink" type="submit" disabled={pending} aria-busy={pending}>{pending ? <><span className="si-spin" aria-hidden="true" /> Creating…</> : <>Create my shop <ArrowRight size={16} /></>}</button>
          </div>
        </div>
      </form>
      <p className="s-auth__alt">Already selling? <Link href="/signin">Sign in</Link></p>
    </div>
  );
}

export function ResendVerification({ email }: { email?: string }) {
  const [state, action, pending] = useActionState(resendVerificationAction, empty);
  if (state.done) return <Alert tone="ok">If that account is waiting for confirmation, a new link is on its way.</Alert>;
  return (
    <form className="s-form" action={action} noValidate>
      <Field id="rv-email" label="Email" error={state.fields?.email}><input id="rv-email" name="email" type="email" autoComplete="email" defaultValue={email} /></Field>
      <button className="s-btn s-btn--line s-btn--block" type="submit" disabled={pending}>{pending ? "Sending…" : "Send the link again"}</button>
    </form>
  );
}

export function ForgotPassword() {
  const [state, action, pending] = useActionState(forgotPasswordAction, empty);
  return (
    <div className="s-auth__box">
      <span className="au-ic" aria-hidden="true"><Icon id="shield" size={22} /></span>
      <h1>Forgot your password?</h1>
      {state.done ? (
        <Alert tone="ok">If an account uses that email, we have sent a reset link. It works for one hour.</Alert>
      ) : (
        <form className="s-form" action={action} noValidate>
          <p>Enter your account email. We will send you a link to choose a new password.</p>
          <Field id="fp-email" label="Email" error={state.fields?.email}><input id="fp-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" /></Field>
          <Submit pending={pending}>Send reset link</Submit>
        </form>
      )}
      <p className="s-auth__alt">Remembered it? <Link href="/signin">Back to sign in</Link></p>
    </div>
  );
}

export function ResetPassword({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPasswordAction, empty);
  const f = state.fields ?? {};
  return (
    <div className="s-auth__box">
      <span className="au-ic" aria-hidden="true"><Icon id="shield" size={22} /></span>
      <h1>Choose a new password</h1>
      <form className="s-form" action={action} noValidate>
        <input type="hidden" name="token" value={token} />
        <div className="s-field"><label htmlFor="rp-pw">New password</label><PasswordInput meter id="rp-pw" name="password" autoComplete="new-password" />{f.password ? <span className="s-field__err" role="alert">{f.password}</span> : <span className="s-field__hint">At least 10 characters, with a number or symbol.</span>}</div>
        <div className="s-field"><label htmlFor="rp-confirm">Type it again</label><PasswordInput id="rp-confirm" name="confirm" autoComplete="new-password" />{f.confirm && <span className="s-field__err" role="alert">{f.confirm}</span>}</div>
        {state.error && <Alert>{state.error} <Link href="/forgot-password">Get a new link</Link></Alert>}
        <Submit pending={pending}>Save password</Submit>
        <p style={{ fontSize: ".85rem", color: "var(--muted)" }}>This signs you out on every device.</p>
      </form>
    </div>
  );
}

/** Signed-in person choosing their own password, e.g. after a temporary one from Gloma Online. */
export function ChangePassword({ forced }: { forced: boolean }) {
  const [state, action, pending] = useActionState(changePasswordAction, empty);
  const f = state.fields ?? {};
  return (
    <div className="s-auth__box">
      <p className="s-label">Your account</p>
      <h1 style={{ marginTop: ".4rem" }}>{forced ? "Choose your own password" : "Change your password"}</h1>
      {forced && <p>You signed in with a temporary password from Gloma Online. Choose a password only you know to continue.</p>}
      <form className="s-form" action={action} noValidate>
        <div className="s-field"><label htmlFor="cp-pw">New password</label><PasswordInput meter id="cp-pw" name="password" autoComplete="new-password" />{f.password ? <span className="s-field__err" role="alert">{f.password}</span> : <span className="s-field__hint">At least 10 characters, with a number or symbol.</span>}</div>
        <div className="s-field"><label htmlFor="cp-confirm">Type it again</label><PasswordInput id="cp-confirm" name="confirm" autoComplete="new-password" />{f.confirm && <span className="s-field__err" role="alert">{f.confirm}</span>}</div>
        {state.error && <Alert>{state.error}</Alert>}
        <Submit pending={pending}>Save password</Submit>
        <p style={{ fontSize: ".85rem", color: "var(--muted)" }}>This signs you out on your other devices.</p>
      </form>
    </div>
  );
}

export function MfaForm({ enroll }: { enroll?: { secret: string; url: string } }) {
  const [state, action, pending] = useActionState(verifyMfaAction, empty);
  return (
    <form className="s-form" action={action} noValidate>
      {enroll && (
        <ol className="s-steps">
          <li>Open an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password…).</li>
          <li>Add an account with this setup key:
            <code className="s-secret" aria-label="Setup key">{enroll.secret.replace(/(.{4})/g, "$1 ").trim()}</code>
            <a href={enroll.url} style={{ fontSize: ".85rem" }}>Open in an authenticator app on this device</a>
          </li>
          <li>Type the 6-digit code it shows.</li>
        </ol>
      )}
      <Field id="mfa-code" label="6-digit code" error={state.fields?.code}>
        <input id="mfa-code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} pattern="\d{6}" className="mono" />
      </Field>
      {state.error && <Alert>{state.error}</Alert>}
      <Submit pending={pending}>{enroll ? "Turn on and continue" : "Verify"}</Submit>
    </form>
  );
}

export function VerifyEmailButton({ token }: { token: string }) {
  const [state, action, pending] = useActionState(verifyEmailAction, empty);
  return (
    <form className="s-form" action={action}>
      <input type="hidden" name="token" value={token} />
      {state.error && <Alert>{state.error}</Alert>}
      <Submit pending={pending}>Confirm my email</Submit>
    </form>
  );
}
