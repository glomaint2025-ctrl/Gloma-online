import type { Metadata } from "next";
import AdminFinanceView from "@/components/finance/AdminFinanceView";
import { requirePermission } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { getAdminFinanceData } from "@/server/finance/service";

export const metadata: Metadata = { title: "Finance & Payouts" };
export const dynamic = "force-dynamic";

export default async function AdminPayoutsPage() {
  await requirePermission("finance.read", "/admin/payouts");
  const data = await getAdminFinanceData(await getDb());

  return (
    <AdminFinanceView
      summary={data.summary}
      awaitingReconciliation={data.awaitingReconciliation}
      withdrawals={data.withdrawals.map((w) => ({
        ...w,
        createdAt: w.createdAt.toISOString(),
      }))}
    />
  );
}
