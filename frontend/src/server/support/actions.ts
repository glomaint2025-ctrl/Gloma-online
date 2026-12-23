"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "../db/client";
import { organizations } from "../db/schema";
import { getAuth, requestCtx } from "../auth/session";
import { attempt, currentActor } from "../auth/guard";
import { hasPermission } from "../auth/rbac";
import { sellerShops } from "../auth/current";
import { fieldErrors } from "../auth/validation";
import type { FormState } from "../auth/actions";
import { customerHelpSchema, helpSchema } from "./topics";
import { sendCustomerHelp, sendHelpRequest, setHelpDone } from "./service";

/** The help form in the reseller hub and the supplier portal. */
export async function sendHelpAction(_: FormState, fd: FormData): Promise<FormState> {
  const keys = ["topic", "subject", "message", "orderRef", "phone"];
  const raw = Object.fromEntries(keys.map((k) => [k, String(fd.get(k) ?? "")]));
  const parsed = helpSchema.safeParse(raw);
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values: raw };
  return attempt(async () => {
    const auth = await getAuth();
    if (!auth || auth.mfaPending) return { error: "Please sign in again, then send your message." };
    // The area comes from the page, but only counts if the person really has that access.
    const want = fd.get("area") === "supplier" ? "Supplier" : "Reseller";
    const area = want === "Supplier" && hasPermission(auth.grants, "supplier.access") ? "Supplier"
      : hasPermission(auth.grants, "seller.access") ? "Reseller" : hasPermission(auth.grants, "supplier.access") ? "Supplier" : null;
    if (!area) return { error: "You don't have access to do that." };
    const db = await getDb();
    let place: string | null = null;
    if (area === "Reseller") place = (await sellerShops(auth))[0]?.name ?? null;
    else {
      const orgId = auth.grants.find((g) => g.organizationId)?.organizationId;
      if (orgId) place = (await db.select({ name: organizations.name }).from(organizations).where(eq(organizations.id, orgId)))[0]?.name ?? null;
    }
    const ref = await sendHelpRequest(db, { userId: auth.user.id, name: auth.user.fullName, email: auth.user.email, area, place }, parsed.data, await requestCtx());
    return { done: true, values: { ref, email: auth.user.email } };
  });
}

/** The help form for people who buy: no sign-in. */
export async function customerHelpAction(_: FormState, fd: FormData): Promise<FormState> {
  const keys = ["topic", "message", "orderRef", "name", "phone", "email"];
  const raw = Object.fromEntries(keys.map((k) => [k, String(fd.get(k) ?? "").trim()]));
  const parsed = customerHelpSchema.safeParse(raw);
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values: raw };
  // Only a program fills in the hidden box; it is told all is well and nothing is kept.
  if (String(fd.get("website") ?? "")) return { done: true, values: { ref: "HLP-000000", phone: parsed.data.phone } };
  return attempt(async () => ({ done: true, values: { ref: await sendCustomerHelp(await getDb(), parsed.data, await requestCtx()), phone: parsed.data.phone } }));
}

/** Admin > Help messages: mark one as answered, or put it back. */
export async function helpDoneAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    const id = String(fd.get("id") ?? "");
    if (!/^[0-9a-f-]{36}$/.test(id)) return { error: "Message not found." };
    await setHelpDone(await getDb(), await currentActor("orders.support"), id, fd.get("done") === "1", await requestCtx());
    revalidatePath("/admin", "layout");
  });
}
