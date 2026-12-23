"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "../db/client";
import { requirePermission, requestCtx } from "../auth/session";
import { BusinessError, orgsWith } from "../auth/actor";
import { ACCOUNT_MISMATCH, sameAccount } from "../auth/validation";
import {
  approveAndPayWithdrawal, reconcileDeliveredOrder, rejectWithdrawal,
  requestWithdrawal, reviewWithdrawal, saveBankAccount, type AccountOwnerType,
} from "./service";

export type ActionState = { ok?: boolean; error?: string; field?: string };

function fail(e: unknown): ActionState {
  if (e instanceof BusinessError) return { error: e.message, field: e.field };
  throw e;
}

function actorOf(auth: { user: { id: string }; grants: import("../auth/rbac").Grant[] }) {
  return { userId: auth.user.id, grants: auth.grants };
}

export async function saveSellerBankAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const auth = await requirePermission("seller.payouts.request", "/seller/payouts");
  const shopId = auth.grants.find((g) => g.role === "seller" && g.shopId)?.shopId;
  if (!shopId) return { error: "Shop not found." };
  if (!sameAccount(String(fd.get("accountNumber") ?? ""), String(fd.get("accountNumberAgain") ?? ""))) return { error: ACCOUNT_MISMATCH, field: "accountNumberAgain" };
  try {
    await saveBankAccount(await getDb(), actorOf(auth), "shop", shopId, {
      bankName: String(fd.get("bankName") ?? ""),
      branchName: String(fd.get("branchName") ?? ""),
      accountName: String(fd.get("accountName") ?? ""),
      accountNumber: String(fd.get("accountNumber") ?? ""),
    }, await requestCtx());
    revalidatePath("/seller/payouts");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function requestSellerWithdrawalAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const auth = await requirePermission("seller.payouts.request", "/seller/payouts");
  const shopId = auth.grants.find((g) => g.role === "seller" && g.shopId)?.shopId;
  if (!shopId) return { error: "Shop not found." };
  const lkr = Number(fd.get("amountLkr") ?? 0);
  const amountCents = Math.round(lkr * 100);
  const key = String(fd.get("idempotencyKey") ?? "") || crypto.randomUUID();
  try {
    await requestWithdrawal(await getDb(), actorOf(auth), "shop", shopId, amountCents, key, await requestCtx());
    revalidatePath("/seller/payouts");
    revalidatePath("/admin/payouts");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function saveSupplierBankAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const auth = await requirePermission("supplier.finance.read", "/supplier/payments");
  const orgId = orgsWith(actorOf(auth), "supplier.finance.read")[0];
  if (!orgId) return { error: "Supplier organisation not found." };
  if (!sameAccount(String(fd.get("accountNumber") ?? ""), String(fd.get("accountNumberAgain") ?? ""))) return { error: ACCOUNT_MISMATCH, field: "accountNumberAgain" };
  try {
    await saveBankAccount(await getDb(), actorOf(auth), "organization", orgId, {
      bankName: String(fd.get("bankName") ?? ""),
      branchName: String(fd.get("branchName") ?? ""),
      accountName: String(fd.get("accountName") ?? ""),
      accountNumber: String(fd.get("accountNumber") ?? ""),
    }, await requestCtx());
    revalidatePath("/supplier/payments");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function requestSupplierWithdrawalAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const auth = await requirePermission("supplier.finance.read", "/supplier/payments");
  const orgId = orgsWith(actorOf(auth), "supplier.finance.read")[0];
  if (!orgId) return { error: "Supplier organisation not found." };
  const lkr = Number(fd.get("amountLkr") ?? 0);
  const amountCents = Math.round(lkr * 100);
  const key = String(fd.get("idempotencyKey") ?? "") || crypto.randomUUID();
  try {
    await requestWithdrawal(await getDb(), actorOf(auth), "organization", orgId, amountCents, key, await requestCtx());
    revalidatePath("/supplier/payments");
    revalidatePath("/admin/payouts");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function reconcileOrderAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const auth = await requirePermission("finance.reconcile", "/admin/payouts");
  try {
    await reconcileDeliveredOrder(
      await getDb(),
      actorOf(auth),
      String(fd.get("orderId") ?? ""),
      String(fd.get("bankReference") ?? ""),
      await requestCtx(),
    );
    revalidatePath("/admin/payouts");
    revalidatePath("/seller/payouts");
    revalidatePath("/supplier/payments");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function reviewWithdrawalAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const auth = await requirePermission("finance.read", "/admin/payouts");
  try {
    await reviewWithdrawal(await getDb(), actorOf(auth), String(fd.get("withdrawalId") ?? ""), await requestCtx());
    revalidatePath("/admin/payouts");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function approveWithdrawalAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const auth = await requirePermission("payouts.execute", "/admin/payouts");
  try {
    await approveAndPayWithdrawal(
      await getDb(),
      actorOf(auth),
      String(fd.get("withdrawalId") ?? ""),
      String(fd.get("bankReference") ?? ""),
      await requestCtx(),
    );
    revalidatePath("/admin/payouts");
    revalidatePath("/seller/payouts");
    revalidatePath("/supplier/payments");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function rejectWithdrawalAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const auth = await requirePermission("payouts.approve", "/admin/payouts");
  try {
    await rejectWithdrawal(
      await getDb(),
      actorOf(auth),
      String(fd.get("withdrawalId") ?? ""),
      String(fd.get("reason") ?? ""),
      await requestCtx(),
    );
    revalidatePath("/admin/payouts");
    revalidatePath("/seller/payouts");
    revalidatePath("/supplier/payments");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export type { AccountOwnerType };
