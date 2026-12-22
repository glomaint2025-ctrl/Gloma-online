import type { Metadata } from "next";
import AdminFinanceView from "@/components/finance/AdminFinanceView";
import { requirePermission } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { getAdminFinanceData } from "@/server/finance/service";
import { bankDetails } from "@/server/orders/service";
import { bankDetailsAction } from "@/server/orders/actions";
import { ActionForm, FieldError } from "@/components/admin/ActionForm";
import { staffCan } from "@/server/auth/rbac";

export const metadata: Metadata = { title: "Finance & Payouts" };
export const dynamic = "force-dynamic";

export default async function AdminPayoutsPage() {
  const auth = await requirePermission("finance.read", "/admin/payouts");
  const db = await getDb();
  const [data, bank] = await Promise.all([getAdminFinanceData(db), bankDetails(db)]);
  const canSet = staffCan(auth.grants, "settings.manage");

  return (
    <>
    <AdminFinanceView
      summary={data.summary}
      awaitingReconciliation={data.awaitingReconciliation}
      withdrawals={data.withdrawals.map((w) => ({
        ...w,
        createdAt: w.createdAt.toISOString(),
      }))}
    />
    <section className="p-card" aria-labelledby="bk-h" style={{ marginTop: "1.2rem" }}>
      <h2 id="bk-h">Bank account for reseller payments</h2>
      <p className="o-sub" style={{ marginBottom: ".8rem" }}>Resellers who pay for their own orders by bank transfer see these details, then upload the slip. You check each slip on the order before approving it.</p>
      {canSet ? (
        <ActionForm action={bankDetailsAction} success="Bank details saved.">
          <div className="p-row">
            <div className="s-field"><label htmlFor="bk-bank">Bank</label><input id="bk-bank" name="bank" defaultValue={bank?.bank ?? ""} maxLength={80} required /><FieldError name="bank" /></div>
            <div className="s-field"><label htmlFor="bk-branch">Branch</label><input id="bk-branch" name="branch" defaultValue={bank?.branch ?? ""} maxLength={80} /></div>
          </div>
          <div className="p-row">
            <div className="s-field"><label htmlFor="bk-name">Account name</label><input id="bk-name" name="name" defaultValue={bank?.name ?? ""} maxLength={120} required /><FieldError name="name" /></div>
            <div className="s-field"><label htmlFor="bk-num">Account number</label><input id="bk-num" name="number" inputMode="numeric" defaultValue={bank?.number ?? ""} maxLength={40} required /><FieldError name="number" /></div>
          </div>
          <div><button className="p-btn" type="submit">Save bank details</button></div>
        </ActionForm>
      ) : <p className="o-sub">{bank ? `${bank.bank} · ${bank.name} · ${bank.number}` : "Not set yet."} Changing these needs the settings permission.</p>}
    </section>
    </>
  );
}
