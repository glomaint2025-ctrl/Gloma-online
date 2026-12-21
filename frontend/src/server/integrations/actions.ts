"use server";

import { revalidatePath } from "next/cache";
import { and, eq, like, or } from "drizzle-orm";
import { getDb, type Db } from "../db/client";
import { apiConnections, courierProviders, shops, webhookState } from "../db/schema";
import { requirePermission, requestCtx } from "../auth/session";
import { audit } from "../auth/service";
import { BusinessError } from "../auth/actor";
import { randomToken, sha256 } from "../lib/crypto";
import { seal } from "../lib/seal";
import { retryDelivery, sendTest } from "./webhooks";
import { webhookUrlProblem } from "./webhook-http";

export type IntegrationActionState = { ok?: boolean; error?: string; plainKey?: string; signingSecret?: string; name?: string };

const newSecret = () => `whsec_${randomToken(24)}`;

/** The reseller shop chosen in the form; null when none. */
async function chosenShop(db: Db, raw: FormDataEntryValue | null) {
  const id = String(raw ?? "");
  if (!id) return null;
  const [s] = /^[0-9a-f-]{36}$/.test(id) ? await db.select({ id: shops.id }).from(shops).where(and(eq(shops.id, id), eq(shops.status, "approved"))) : [];
  if (!s) throw new BusinessError("Choose an approved shop.");
  return s.id;
}

export async function createApiKeyAction(_: IntegrationActionState, fd: FormData): Promise<IntegrationActionState> {
  const auth = await requirePermission("settings.manage", "/admin/integrations");
  const name = String(fd.get("name") ?? "").trim();
  const partner = String(fd.get("partner") ?? "onlinexco").trim().toLowerCase() || "onlinexco";
  const webhookUrl = String(fd.get("webhookUrl") ?? "").trim() || null;
  if (name.length < 2) return { error: "Enter a connection name." };
  const problem = webhookUrl && partner !== "courier" ? webhookUrlProblem(webhookUrl) : null;
  if (problem) return { error: problem };

  const db = await getDb();
  // A courier's key can only send that courier's tracking updates; it reads no orders, prices or balances.
  let scopes = "products:read,inventory:read,orders:read,orders:write,tracking:read,finance:read";
  if (partner === "courier") {
    const [courier] = await db.select({ code: courierProviders.code }).from(courierProviders)
      .where(and(eq(courierProviders.code, String(fd.get("courierCode") ?? "")), eq(courierProviders.active, true)));
    if (!courier) return { error: "Choose an active courier for this key. Add couriers in Admin > Couriers." };
    scopes = `tracking:write:${courier.code}`;
  }

  let shopId: string | null = null, signingSecret: string | undefined, webhookSecret: string | null = null;
  try {
    if (partner !== "courier") shopId = await chosenShop(db, fd.get("shopId"));
    if (webhookUrl && partner !== "courier") { signingSecret = newSecret(); webhookSecret = seal(signingSecret, "The webhook"); }
  } catch (e) {
    if (e instanceof BusinessError) return { error: e.message };
    throw e;
  }

  const plainKey = `gloma_live_${randomToken(24)}`;
  const keyPrefix = plainKey.slice(0, 18);
  const keyHash = sha256(plainKey);
  const [created] = await db
    .insert(apiConnections)
    .values({
      name,
      partner,
      keyPrefix,
      keyHash,
      shopId,
      webhookUrl: partner === "courier" ? null : webhookUrl, // couriers send updates to us, not the other way round
      webhookSecret,
      scopes,
      createdBy: auth.user.id,
    })
    .returning({ id: apiConnections.id });

  await audit(db, await requestCtx(), "integrations.api_key_created", {
    actor: auth.user.id,
    targetType: "api_connection",
    targetId: created.id,
    metadata: { name, partner, keyPrefix, scopes, shopId, webhookUrl },
  });
  revalidatePath("/admin/integrations");
  return { ok: true, plainKey, signingSecret, name };
}

export async function revokeApiKeyAction(_: IntegrationActionState, fd: FormData): Promise<IntegrationActionState> {
  const auth = await requirePermission("settings.manage", "/admin/integrations");
  const id = String(fd.get("id") ?? "");
  if (!id) return { error: "Missing connection ID." };
  const db = await getDb();
  await db.update(apiConnections).set({ active: false, updatedAt: new Date() }).where(eq(apiConnections.id, id));
  await audit(db, await requestCtx(), "integrations.api_key_revoked", {
    actor: auth.user.id,
    targetType: "api_connection",
    targetId: id,
  });
  revalidatePath("/admin/integrations");
  return { ok: true };
}

/** Changes a partner's shop and webhook address. A new address gets a signing secret, shown once. */
export async function updateConnectionAction(_: IntegrationActionState, fd: FormData): Promise<IntegrationActionState> {
  const auth = await requirePermission("settings.manage", "/admin/integrations");
  const id = String(fd.get("id") ?? "");
  const webhookUrl = String(fd.get("webhookUrl") ?? "").trim() || null;
  const problem = webhookUrl ? webhookUrlProblem(webhookUrl) : null;
  if (problem) return { error: problem };
  const db = await getDb();
  try {
    const [c] = await db.select().from(apiConnections).where(and(eq(apiConnections.id, id), eq(apiConnections.active, true)));
    if (!c || c.partner === "courier") return { error: "This connection can't be changed." };
    const wanted = String(fd.get("shopId") ?? "");
    const shopId = wanted === c.shopId ? c.shopId : await chosenShop(db, wanted); // a linked shop that was suspended since stays
    const signingSecret = webhookUrl && (!c.webhookSecret || fd.get("newSecret") === "on") ? newSecret() : undefined;
    const sealed = signingSecret && seal(signingSecret, "The webhook");
    await db.transaction(async (tx) => {
      await tx.update(apiConnections).set({ shopId, webhookUrl, ...(sealed ? { webhookSecret: sealed } : {}), updatedAt: new Date() }).where(eq(apiConnections.id, id));
      // Start again from how the new shop's orders are now, or its whole history would be sent as changes.
      if (shopId !== c.shopId) await tx.delete(webhookState).where(and(eq(webhookState.connectionId, id), or(eq(webhookState.key, "ready"), like(webhookState.key, "order:%"))));
    });
    await audit(db, await requestCtx(), "integrations.connection_updated", {
      actor: auth.user.id, targetType: "api_connection", targetId: id,
      metadata: { before: { shopId: c.shopId, webhookUrl: c.webhookUrl }, after: { shopId, webhookUrl }, newSecret: !!signingSecret },
    });
    revalidatePath("/admin/integrations");
    return { ok: true, signingSecret, name: c.name };
  } catch (e) {
    if (e instanceof BusinessError) return { error: e.message };
    throw e;
  }
}

export async function testWebhookAction(_: IntegrationActionState, fd: FormData): Promise<IntegrationActionState> {
  await requirePermission("settings.manage", "/admin/integrations");
  const r = await sendTest(await getDb(), String(fd.get("id") ?? ""));
  revalidatePath("/admin/integrations");
  return r.ok ? { ok: true } : { error: r.error };
}

export async function retryWebhookAction(_: IntegrationActionState, fd: FormData): Promise<IntegrationActionState> {
  await requirePermission("settings.manage", "/admin/integrations");
  const ok = await retryDelivery(await getDb(), String(fd.get("id") ?? ""));
  revalidatePath("/admin/integrations");
  return ok ? { ok: true } : { error: "Already delivered." };
}
