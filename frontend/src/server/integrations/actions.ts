"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { getDb } from "../db/client";
import { apiConnections, courierProviders } from "../db/schema";
import { requirePermission, requestCtx } from "../auth/session";
import { audit } from "../auth/service";
import { randomToken, sha256 } from "../lib/crypto";

export type IntegrationActionState = { ok?: boolean; error?: string; plainKey?: string; name?: string };

export async function createApiKeyAction(_: IntegrationActionState, fd: FormData): Promise<IntegrationActionState> {
  const auth = await requirePermission("settings.manage", "/admin/integrations");
  const name = String(fd.get("name") ?? "").trim();
  const partner = String(fd.get("partner") ?? "onlinexco").trim().toLowerCase() || "onlinexco";
  const webhookUrl = String(fd.get("webhookUrl") ?? "").trim() || null;
  if (name.length < 2) return { error: "Enter a connection name." };
  if (webhookUrl && !webhookUrl.startsWith("https://")) {
    return { error: "Webhook URL must start with https://" };
  }

  const db = await getDb();
  // A courier's key can only send that courier's tracking updates; it reads no orders, prices or balances.
  let scopes = "products:read,inventory:read,orders:read,orders:write,tracking:read,finance:read";
  if (partner === "courier") {
    const [courier] = await db.select({ code: courierProviders.code }).from(courierProviders)
      .where(and(eq(courierProviders.code, String(fd.get("courierCode") ?? "")), eq(courierProviders.active, true)));
    if (!courier) return { error: "Choose an active courier for this key. Add couriers in Admin > Couriers." };
    scopes = `tracking:write:${courier.code}`;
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
      webhookUrl,
      scopes,
      createdBy: auth.user.id,
    })
    .returning({ id: apiConnections.id });

  await audit(db, await requestCtx(), "integrations.api_key_created", {
    actor: auth.user.id,
    targetType: "api_connection",
    targetId: created.id,
    metadata: { name, partner, keyPrefix, scopes },
  });
  revalidatePath("/admin/integrations");
  return { ok: true, plainKey, name };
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
