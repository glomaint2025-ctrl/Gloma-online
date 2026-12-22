"use server";

import { eq } from "drizzle-orm";
import { getDb } from "../db/client";
import { organizations } from "../db/schema";
import { getAuth, requestCtx } from "../auth/session";
import { attempt } from "../auth/guard";
import { hasPermission } from "../auth/rbac";
import { sellerShops } from "../auth/current";
import { fieldErrors } from "../auth/validation";
import type { FormState } from "../auth/actions";
import { helpSchema } from "./topics";
import { sendHelpRequest } from "./service";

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
