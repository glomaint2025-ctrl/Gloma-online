import type { Metadata } from "next";
import { asc, desc, eq } from "drizzle-orm";
import AdminIntegrationsView from "@/components/admin/AdminIntegrationsView";
import { requirePermission } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { apiConnections, courierProviders } from "@/server/db/schema";

export const metadata: Metadata = { title: "API Integrations" };
export const dynamic = "force-dynamic";

export default async function AdminIntegrationsPage() {
  await requirePermission("settings.manage", "/admin/integrations");
  const db = await getDb();
  const [rows, couriers] = await Promise.all([
    db.select().from(apiConnections).orderBy(desc(apiConnections.createdAt)).limit(50),
    db.select({ code: courierProviders.code, name: courierProviders.name }).from(courierProviders).where(eq(courierProviders.active, true)).orderBy(asc(courierProviders.name)),
  ]);
  const apiBase = (process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:8080").replace(/\/$/, "");

  return (
    <AdminIntegrationsView
      apiBase={apiBase}
      couriers={couriers}
      connections={rows.map((r) => ({
        id: r.id,
        name: r.name,
        partner: r.partner,
        keyPrefix: r.keyPrefix,
        scopes: r.scopes,
        webhookUrl: r.webhookUrl,
        active: r.active,
        lastUsedAt: r.lastUsedAt?.toISOString() ?? null,
        createdAt: r.createdAt.toISOString(),
      }))}
    />
  );
}
