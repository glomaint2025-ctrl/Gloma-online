"use client";

import Link from "next/link";
import { useActionState } from "react";
import { registerCustomerAction, type FormState } from "@/server/auth/actions";

export default function CustomerSignup() {
  const [state, action, pending] = useActionState(registerCustomerAction, {} as FormState);
  const fields = state.fields ?? {};
  const values = state.values ?? {};
  return (
    <div className="s-auth__box">
      <p className="s-label">Customers</p>
      <h1 style={{ marginTop: ".4rem" }}>Create your Gloma account</h1>
      <p>Save your details for a smoother shopping experience. No admin approval is needed; just confirm your email to get started.</p>
      <form className="s-form" action={action} noValidate>
        <div className="s-field">
          <label htmlFor="cu-name">Your name</label>
          <input id="cu-name" name="fullName" autoComplete="name" defaultValue={values.fullName} aria-invalid={!!fields.fullName} required />
          {fields.fullName && <span className="s-field__err" role="alert">{fields.fullName}</span>}
        </div>
        <div className="s-field">
          <label htmlFor="cu-email">Email</label>
          <input id="cu-email" name="email" type="email" autoComplete="email" defaultValue={values.email} aria-invalid={!!fields.email} required />
          {fields.email && <span className="s-field__err" role="alert">{fields.email}</span>}
        </div>
        <div className="s-field">
          <label htmlFor="cu-password">Password</label>
          <input id="cu-password" name="password" type="password" autoComplete="new-password" aria-invalid={!!fields.password} required />
          <span className="s-field__hint">At least 10 characters, with a number or symbol.</span>
          {fields.password && <span className="s-field__err" role="alert">{fields.password}</span>}
        </div>
        {state.error && <p className="s-field__err" role="alert">{state.error}</p>}
        <button className="s-btn s-btn--ink s-btn--block" type="submit" disabled={pending} aria-busy={pending}>
          {pending ? "Creating account…" : "Create customer account"}
        </button>
      </form>
      <p className="s-auth__alt">Already have an account? <Link href="/signin">Sign in</Link></p>
      <p className="s-auth__alt">Selling or supplying? <Link href="/create-shop">Reseller</Link> · <Link href="/supplier-signup">Supplier</Link></p>
    </div>
  );
}
