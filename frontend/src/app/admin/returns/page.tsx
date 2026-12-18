import type { Metadata } from "next";
import AdminReturnsView from "@/components/finance/AdminReturnsView";
import { requirePermission } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { getAdminReturnsAndDisputes } from "@/server/returns/service";

export const metadata: Metadata = { title: "Returns & Disputes" };
export const dynamic = "force-dynamic";

export default async function AdminReturnsPage() {
  await requirePermission("returns.manage", "/admin/returns");
  const data = await getAdminReturnsAndDisputes(await getDb());

  return (
    <AdminReturnsView
      returns={data.returns.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }))}
      disputes={data.disputes.map((d) => ({ ...d, createdAt: d.createdAt.toISOString() }))}
      warehouses={data.warehouses}
    />
  );
}
