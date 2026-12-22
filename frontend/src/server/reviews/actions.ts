"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "../db/client";
import { requestCtx } from "../auth/session";
import { attempt, currentActor } from "../auth/guard";
import { BusinessError } from "../auth/actor";
import type { FormState } from "../auth/actions";
import * as svc from "./service";

/** From the customer's order page: their key proves they bought it. */
export async function submitReviewAction(key: string, itemId: string, rating: number, body: string): Promise<{ ok?: boolean; error?: string }> {
  try {
    await svc.submitReview(await getDb(), String(key), { itemId: String(itemId), rating: Number(rating), body: String(body ?? "").slice(0, 2000) }, await requestCtx());
    return { ok: true };
  } catch (e) {
    if (e instanceof BusinessError) return { error: e.message };
    return { error: "Your review didn't save. Try again." };
  }
}

export async function hideReviewAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    const hide = fd.get("hide") === "1";
    await svc.setReviewHidden(await getDb(), await currentActor("products.review"), String(fd.get("id") ?? ""), hide, await requestCtx());
    revalidatePath("/admin/reviews");
    return { done: true, code: hide ? "hidden" : "shown" };
  });
}
