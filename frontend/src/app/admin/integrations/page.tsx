import type { Metadata } from "next";
import { asc, desc, eq } from "drizzle-orm";
import AdminIntegrationsView from "@/components/admin/AdminIntegrationsView";
import { requirePermission } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { apiConnections, courierProviders, shops, webhookDeliveries } from "@/server/db/schema";
import { appUrl } from "@/server/env";

export const metadata: Metadata = { title: "API Integrations" };
export const dynamic = "force-dynamic";

export default async function AdminIntegrationsPage() {
  await requirePermission("settings.manage", "/admin/integrations");
  const db = await getDb();
  const [rows, couriers, shopRows, sent] = await Promise.all([
    db.select().from(apiConnections).orderBy(desc(apiConnections.createdAt)).limit(50),
    db.select({ code: courierProviders.code, name: courierProviders.name }).from(courierProviders).where(eq(courierProviders.active, true)).orderBy(asc(courierProviders.name)),
    db.select({ id: shops.id, name: shops.name, handle: shops.handle, status: shops.status }).from(shops).orderBy(asc(shops.name)),
    db.select({ d: webhookDeliveries, name: apiConnections.name }).from(webhookDeliveries).innerJoin(apiConnections, eq(apiConnections.id, webhookDeliveries.connectionId))
      .orderBy(desc(webhookDeliveries.createdAt)).limit(20)
      .catch((e: unknown) => { console.error("integrations: run npm run db:migrate", e); return null; }), // tables from migration 0016
  ]);
  const apiBase = (process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:8080").replace(/\/$/, "");

  return (
    <AdminIntegrationsView
      apiBase={apiBase}
      ordersBase={appUrl()}
      shops={shopRows.filter((s) => s.status === "approved" || rows.some((r) => r.shopId === s.id)).map(({ id, name, handle }) => ({ id, name: `${name} (${handle})` }))}
      deliveries={sent && sent.map(({ d, name }) => ({
        id: d.id, name, event: d.event, attempts: d.attempts, error: d.error, createdAt: d.createdAt.toISOString(),
        state: d.deliveredAt ? "delivered" as const : d.nextAttemptAt ? "waiting" as const : "failed" as const,
      }))}
      couriers={couriers}
      connections={rows.map((r) => ({
        id: r.id,
        name: r.name,
        partner: r.partner,
        keyPrefix: r.keyPrefix,
        scopes: r.scopes,
        webhookUrl: r.webhookUrl,
        shopId: r.shopId,
        hasSecret: r.webhookSecret !== null,
        active: r.active,
        lastUsedAt: r.lastUsedAt?.toISOString() ?? null,
        createdAt: r.createdAt.toISOString(),
      }))}
    />
  );
}
