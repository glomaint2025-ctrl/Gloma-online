"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getDb } from "../db/client";
import { apiConnections } from "../db/schema";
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

  const plainKey = `gloma_live_${randomToken(24)}`;
  const keyPrefix = plainKey.slice(0, 18);
  const keyHash = sha256(plainKey);
  const db = await getDb();
  const [created] = await db
    .insert(apiConnections)
    .values({
      name,
      partner,
      keyPrefix,
      keyHash,
      webhookUrl,
      scopes: "products:read,inventory:read,orders:read,orders:write,tracking:read,finance:read",
      createdBy: auth.user.id,
    })
    .returning({ id: apiConnections.id });

  await audit(db, await requestCtx(), "integrations.api_key_created", {
    actor: auth.user.id,
    targetType: "api_connection",
    targetId: created.id,
    metadata: { name, partner, keyPrefix },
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
