"use server";

import { redirect } from "next/navigation";
import { getDb } from "../db/client";
import { appUrl, encryptionKey, sellerAutoApprove } from "../env";
import { homeFor } from "./rbac";
import { passedRobotCheck, ROBOT_FIELD } from "./robot";
import * as auth from "./service";
import { clearSessionCookie, getAuth, requestCtx, sessionToken, setSessionCookie } from "./session";
import { emailSchema, fieldErrors, handleSchema, passwordSchema, sellerDetailsSchema, sellerSignupSchema, signInSchema } from "./validation";
import { revalidatePath } from "next/cache";
import { attempt, currentActor } from "./guard";
import { changeOwnPassword } from "../admin/accounts";
import { BusinessError } from "./actor";

export type FormState = { error?: string; code?: string; fields?: Record<string, string>; done?: boolean; values?: Record<string, string> };

/** Only same-site relative paths are allowed as a post-sign-in destination (no open redirects). */
const safeNext = (v: FormDataEntryValue | null) => {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : null;
};

export async function signInAction(_: FormState, fd: FormData): Promise<FormState> {
  const values = { email: String(fd.get("email") ?? "") };
  const parsed = signInSchema.safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values };
  if (!(await passedRobotCheck(fd.get(ROBOT_FIELD)))) return { error: "Please tick the \"not a robot\" box, then sign in again.", code: "robot", values };
  const db = await getDb();
  const r = await auth.signIn(db, parsed.data.email, parsed.data.password, await requestCtx());
  if (!r.ok) return { error: r.error, code: r.code, values };
  await setSessionCookie(r.value.token, r.value.expiresAt);
  if (r.value.mfa !== "none") redirect("/signin/mfa");
  redirect(safeNext(fd.get("next")) ?? homeFor(r.value.grants));
}

export async function signOutAction() {
  const token = await sessionToken();
  if (token) {
    const db = await getDb();
    const a = await getAuth();
    await auth.invalidateSession(db, token);
    if (a) await auth.audit(db, await requestCtx(), "auth.signout", { actor: a.user.id, targetType: "user", targetId: a.user.id });
  }
  await clearSessionCookie();
  redirect("/");
}

export async function checkHandleAction(raw: string): Promise<{ ok: boolean; message: string }> {
  const p = handleSchema.safeParse(raw);
  if (!p.success) return { ok: false, message: p.error.issues[0].message };
  const db = await getDb();
  if (!(await auth.rateLimit(db, `handle:ip:${(await requestCtx()).ip ?? "?"}`, 120, 60_000))) return { ok: false, message: "Too many checks. Wait a minute." };
  return (await auth.handleAvailable(db, p.data)) ? { ok: true, message: "This link is free." } : { ok: false, message: "That link is taken. Try another." };
}

/** The link a new shop with this name would get (shown on the sign-up form; the server makes it again when the shop is created). */
export async function previewHandleAction(name: string): Promise<{ handle: string } | { error: string }> {
  const n = String(name ?? "").trim().slice(0, 60);
  if (n.length < 3) return { error: "short" };
  const db = await getDb();
  if (!(await auth.rateLimit(db, `handle:ip:${(await requestCtx()).ip ?? "?"}`, 120, 60_000))) return { error: "Too many checks. Wait a minute." };
  return { handle: await auth.makeHandle(db, n) };
}

export async function registerSellerAction(_: FormState, fd: FormData): Promise<FormState> {
  const raw = Object.fromEntries(["fullName", "email", "phone", "shopName", "handle", "district", "nic", "address", "bankName", "branchName", "accountName", "accountNumber", "accountNumberAgain"].map((k) => [k, String(fd.get(k) ?? "")]));
  const channels = fd.getAll("sellChannels").map(String);
  // Bank details are optional for resellers, but if any is filled in, all four are checked.
  const bankGiven = ["bankName", "branchName", "accountName", "accountNumber"].some((k) => raw[k].trim());
  const bank = bankGiven ? { bankName: raw.bankName, branchName: raw.branchName, accountName: raw.accountName, accountNumber: raw.accountNumber, accountNumberAgain: raw.accountNumberAgain } : undefined;
  const parsed = sellerSignupSchema.safeParse({ ...raw, sellChannels: channels, bank, password: fd.get("password"), acceptTerms: fd.get("acceptTerms") === "on" });
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values: raw };
  const db = await getDb();
  const r = await auth.registerSeller(db, parsed.data, await requestCtx(), { autoApprove: sellerAutoApprove(), appUrl: appUrl() });
  if (!r.ok) return r.field ? { fields: { [r.field]: r.error }, values: raw } : { error: r.error, values: raw };
  redirect(`/verify-email?sent=1&email=${encodeURIComponent(parsed.data.email)}`);
}

export async function resendVerificationAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = emailSchema.safeParse(fd.get("email"));
  if (!p.success) return { fields: { email: p.error.issues[0].message } };
  await auth.resendVerification(await getDb(), p.data, await requestCtx(), appUrl());
  return { done: true };
}

export async function forgotPasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = emailSchema.safeParse(fd.get("email"));
  if (!p.success) return { fields: { email: p.error.issues[0].message } };
  await auth.requestPasswordReset(await getDb(), p.data, await requestCtx(), appUrl());
  return { done: true }; // identical answer whether or not the account exists
}

export async function resetPasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const pw = passwordSchema.safeParse(fd.get("password"));
  if (!pw.success) return { fields: { password: pw.error.issues[0].message } };
  if (fd.get("password") !== fd.get("confirm")) return { fields: { confirm: "The two passwords are different." } };
  const r = await auth.resetPassword(await getDb(), String(fd.get("token") ?? ""), pw.data, await requestCtx());
  if (!r.ok) return r.field ? { fields: { [r.field]: r.error } } : { error: r.error };
  await clearSessionCookie();
  redirect("/signin?reset=1");
}

export async function verifyMfaAction(_: FormState, fd: FormData): Promise<FormState> {
  const a = await getAuth();
  if (!a) redirect("/signin");
  const r = await auth.verifyMfa(await getDb(), a.user.id, a.session.sessionId, String(fd.get("code") ?? ""), encryptionKey(), await requestCtx());
  if (!r.ok) return r.field ? { fields: { [r.field]: r.error } } : { error: r.error };
  redirect(homeFor(a.grants));
}

/** Email links open a page with a button, so link scanners that prefetch URLs cannot use up the token. */
export async function verifyEmailAction(_: FormState, fd: FormData): Promise<FormState> {
  const r = await auth.verifyEmail(await getDb(), String(fd.get("token") ?? ""), await requestCtx());
  if (!r.ok) return { error: r.error };
  redirect("/signin?verified=1");
}

/** The signed-in person chooses a new password (required after a temporary password from Gloma Online). */
export async function changePasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const auth = await getAuth();
  if (!auth || auth.mfaPending) redirect("/signin");
  const password = String(fd.get("password") ?? ""), again = String(fd.get("confirm") ?? "");
  if (password !== again) return { fields: { confirm: "The two passwords don't match." } };
  try {
    await changeOwnPassword(await getDb(), auth.user.id, auth.session.sessionId, password, await requestCtx());
  } catch (e) {
    if (e instanceof BusinessError) return { fields: { password: e.message } };
    throw e;
  }
  redirect(homeFor(auth.grants));
}

export async function updateSellerDetailsAction(_: FormState, fd: FormData): Promise<FormState> {
  const raw = Object.fromEntries(["nic", "address", "district"].map((k) => [k, String(fd.get(k) ?? "")]));
  const parsed = sellerDetailsSchema.safeParse({ ...raw, sellChannels: fd.getAll("sellChannels").map(String) });
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values: raw };
  return attempt(async () => {
    const actor = await currentActor("seller.shop.manage");
    await auth.updateSellerDetails(await getDb(), actor, parsed.data, await requestCtx());
    revalidatePath("/seller/details");
    return { done: true };
  });
}
