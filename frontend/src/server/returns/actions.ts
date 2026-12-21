"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "../db/client";
import { requirePermission, requestCtx } from "../auth/session";
import { BusinessError } from "../auth/actor";
import {
  createDispute, inspectReturn, openReturnCase, receiveReturnAtWarehouse, resolveDispute,
  type InspectionOutcomeValue, type ReturnReasonValue,
} from "./service";

export type ReturnActionState = { ok?: boolean; error?: string };

function fail(e: unknown): ReturnActionState {
  if (e instanceof BusinessError) return { error: e.message };
  throw e;
}

export async function openReturnAction(_: ReturnActionState, fd: FormData): Promise<ReturnActionState> {
  const auth = await requirePermission("returns.manage", "/admin/returns");
  const chargeCents = Math.round(Number(fd.get("returnChargeLkr") ?? 0) * 100);
  try {
    await openReturnCase(
      await getDb(),
      { userId: auth.user.id, grants: auth.grants },
      String(fd.get("orderReference") ?? ""),
      String(fd.get("reason") ?? "delivery_failed") as ReturnReasonValue,
      chargeCents,
      await requestCtx(),
    );
    revalidatePath("/admin/returns");
    revalidatePath("/admin/orders");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function receiveReturnAction(_: ReturnActionState, fd: FormData): Promise<ReturnActionState> {
  const auth = await requirePermission("returns.manage", "/admin/returns");
  try {
    await receiveReturnAtWarehouse(
      await getDb(),
      { userId: auth.user.id, grants: auth.grants },
      String(fd.get("returnCaseId") ?? ""),
      String(fd.get("warehouseId") ?? ""),
      await requestCtx(),
    );
    revalidatePath("/admin/returns");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function inspectReturnAction(_: ReturnActionState, fd: FormData): Promise<ReturnActionState> {
  const auth = await requirePermission("returns.manage", "/admin/returns");
  const refundCents = Math.round(Number(fd.get("refundLkr") ?? 0) * 100);
  try {
    await inspectReturn(
      await getDb(),
      { userId: auth.user.id, grants: auth.grants },
      String(fd.get("returnCaseId") ?? ""),
      String(fd.get("outcome") ?? "good") as InspectionOutcomeValue,
      String(fd.get("notes") ?? ""),
      refundCents,
      await requestCtx(),
    );
    revalidatePath("/admin/returns");
    revalidatePath("/admin/payouts");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function createDisputeAction(_: ReturnActionState, fd: FormData): Promise<ReturnActionState> {
  const auth = await requirePermission("returns.manage", "/admin/returns");
  const holdCents = Math.round(Number(fd.get("holdLkr") ?? 0) * 100);
  try {
    await createDispute(
      await getDb(),
      { userId: auth.user.id, grants: auth.grants },
      {
        orderReference: String(fd.get("orderReference") ?? ""),
        subject: String(fd.get("subject") ?? ""),
        description: String(fd.get("description") ?? ""),
        holdCents,
        holdFrom: fd.get("holdFrom") === "supplier" ? "supplier" : "shop",
      },
      await requestCtx(),
    );
    revalidatePath("/admin/returns");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function resolveDisputeAction(_: ReturnActionState, fd: FormData): Promise<ReturnActionState> {
  const auth = await requirePermission("returns.manage", "/admin/returns");
  try {
    await resolveDispute(
      await getDb(),
      { userId: auth.user.id, grants: auth.grants },
      String(fd.get("disputeId") ?? ""),
      String(fd.get("resolution") ?? ""),
      await requestCtx(),
      fd.get("outcome") === "deduct" ? "deduct" : "release",
    );
    revalidatePath("/admin/returns");
    revalidatePath("/seller/payouts");
    revalidatePath("/supplier/payments");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
