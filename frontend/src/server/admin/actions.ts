"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "../db/client";
import { requestCtx } from "../auth/session";
import { attempt, currentActor } from "../auth/guard";
import type { FormState } from "../auth/actions";
import * as svc from "./service";
import { markAlertsRead } from "./alerts";
import { adjustSmarttimeStock } from "../warehouse/service";
import { changeUserRole, createAccount, issueTemporaryPassword } from "./accounts";
import { isRole, type Role } from "../auth/rbac";
import { BusinessError } from "../auth/actor";
import { emailPeople } from "./messages";

export async function userStatusAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    const status = String(fd.get("status"));
    if (!["active", "suspended", "disabled"].includes(status)) return { error: "Unknown status." };
    await svc.changeUserStatus(await getDb(), await currentActor("users.manage"), String(fd.get("userId")), status as "active", String(fd.get("reason") ?? ""), await requestCtx());
    revalidatePath("/admin/users");
  });
}

export async function resetMfaAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    await svc.resetUserMfa(await getDb(), await currentActor("users.manage"), String(fd.get("userId")), await requestCtx());
    revalidatePath("/admin/users");
  });
}

export async function reviewShopAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    const decision = String(fd.get("decision"));
    if (!["approve", "suspend", "reinstate"].includes(decision)) return { error: "Unknown decision." };
    await svc.reviewShop(await getDb(), await currentActor("sellers.review"), String(fd.get("shopId")), decision as "approve", String(fd.get("reason") ?? ""), await requestCtx());
    revalidatePath("/admin/sellers", "layout");
  });
}

export async function markAlertsReadAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    const id = String(fd.get("alertId") ?? "");
    await markAlertsRead(await getDb(), await currentActor("orders.read_all"), /^[0-9a-f-]{36}$/.test(id) ? id : undefined);
    revalidatePath("/admin", "layout");
  });
}

export async function smarttimeStockAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    const qty = Number(String(fd.get("qty") ?? "").trim());
    const dir = fd.get("dir") === "out" ? -1 : 1;
    if (!Number.isInteger(qty) || qty < 1) return { fields: { qty: "Enter how many, e.g. 10." } };
    await adjustSmarttimeStock(await getDb(), await currentActor("orders.support"), { variantId: String(fd.get("variantId") ?? ""), delta: dir * qty, note: String(fd.get("note") ?? "") }, await requestCtx());
    revalidatePath("/admin/catalogue");
    revalidatePath("/admin/orders", "layout");
    return { done: true, code: dir > 0 ? `Added ${qty} to the Gloma Online warehouse.` : `Took ${qty} off the Gloma Online warehouse.` };
  });
}

export async function createAccountAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    const g = (k: string) => String(fd.get(k) ?? "").trim();
    const kindRaw = g("kind");
    const kind = kindRaw === "supplier" ? "supplier" : kindRaw === "staff" ? "staff" : "reseller";
    const base = { fullName: g("fullName"), email: g("email"), phone: g("phone"), district: g("district") || null };
    const role = g("role");
    if (kind === "staff" && !isRole(role)) return { fields: { role: "Choose a role." } };
    const r = await createAccount(await getDb(), await currentActor("users.manage"),
      kind === "reseller" ? { kind, ...base, shopName: g("shopName"), handle: g("handle") }
        : kind === "supplier" ? { kind, ...base, businessName: g("businessName"), address: g("address") || null }
        : { kind, fullName: g("fullName"), email: g("email"), phone: g("phone"), role: role as Role, organizationId: g("organizationId") || null },
      await requestCtx());
    revalidatePath("/admin/users");
    revalidatePath(kind === "reseller" ? "/admin/sellers" : kind === "supplier" ? "/admin/suppliers" : "/admin/users");
    return { done: true, code: "saved", values: { email: r.email, password: r.password } };
  });
}

export async function temporaryPasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    const r = await issueTemporaryPassword(await getDb(), await currentActor("users.manage"), String(fd.get("userId") ?? ""), await requestCtx());
    revalidatePath("/admin/users");
    return { done: true, code: "saved", values: { email: r.email, password: r.password } };
  });
}

export async function changeUserRoleAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    const role = String(fd.get("role") ?? "");
    if (!isRole(role)) return { fields: { role: "Choose a valid role." } };
    const userId = String(fd.get("userId") ?? "");
    const result = await changeUserRole(await getDb(), await currentActor("roles.manage"), {
      userId,
      role,
      shopId: String(fd.get("shopId") ?? ""),
      shopName: String(fd.get("shopName") ?? ""),
      handle: String(fd.get("handle") ?? ""),
      district: String(fd.get("district") ?? ""),
      organizationId: String(fd.get("organizationId") ?? ""),
      businessName: String(fd.get("businessName") ?? ""),
      legalName: String(fd.get("legalName") ?? ""),
      registrationNo: String(fd.get("registrationNo") ?? ""),
      address: String(fd.get("address") ?? ""),
      acceptTerms: fd.get("acceptTerms") === "on",
    }, await requestCtx());
    revalidatePath("/admin/users");
    revalidatePath(`/admin/users/${userId}/roles`);
    revalidatePath("/admin/sellers");
    revalidatePath("/admin/suppliers");
    return {
      done: true,
      code: result.pendingApproval
        ? "Role updated. This application is pending Gloma Online approval; the user will see that message when they try to sign in."
        : "Role updated. The user has been signed out and must sign in again.",
    };
  });
}

export type EmailPeopleResult = { sent: string[]; failed: string[]; full: boolean; error?: string };

/** Emails one batch of suppliers and resellers. The page calls it again for the next batch, so it can show how far it is. */
export async function emailPeopleAction(input: { ids: string[]; subject: string; message: string; link: boolean }): Promise<EmailPeopleResult> {
  const actor = await currentActor("users.manage");
  try {
    return await emailPeople(await getDb(), actor, { ids: Array.isArray(input?.ids) ? input.ids.map(String) : [], subject: String(input?.subject ?? ""), message: String(input?.message ?? ""), link: input?.link === true }, await requestCtx());
  } catch (e) {
    if (!(e instanceof BusinessError)) console.error("[emailPeople]", e);
    return { sent: [], failed: [], full: false, error: e instanceof BusinessError ? e.message : "Something went wrong. Please try again." };
  }
}
