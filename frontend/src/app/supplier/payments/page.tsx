import type { Metadata } from "next";
import AccountPayoutsView from "@/components/finance/AccountPayoutsView";
import { requirePermission } from "@/server/auth/session";
import { orgsWith } from "@/server/auth/actor";
import { getDb } from "@/server/db/client";
import { getAccountBalances, getBankAccount, listOwnerLedger, listOwnerWithdrawals } from "@/server/finance/service";
import { requestSupplierWithdrawalAction, saveSupplierBankAction } from "@/server/finance/actions";

export const metadata: Metadata = { title: "Payments" };
export const dynamic = "force-dynamic";

export default async function SupplierPaymentsPage() {
  const auth = await requirePermission("supplier.finance.read", "/supplier/payments");
  const orgId = orgsWith({ userId: auth.user.id, grants: auth.grants }, "supplier.finance.read")[0];
  if (!orgId) {
    return <p style={{ padding: "2rem" }}>No supplier organisation is linked to this account.</p>;
  }
  const db = await getDb();
  const [balances, bank, withdrawals, ledger] = await Promise.all([
    getAccountBalances(db, "organization", orgId),
    getBankAccount(db, "organization", orgId),
    listOwnerWithdrawals(db, "organization", orgId),
    listOwnerLedger(db, "organization", orgId),
  ]);

  return (
    <AccountPayoutsView
      title="Supplier earnings & payouts"
      subtitle="Track your pending and settled supplier earnings and request bank transfers."
      balances={balances}
      bank={bank ? { bankName: bank.bankName, branchName: bank.branchName, accountName: bank.accountName, accountNumber: bank.accountNumber } : null}
      withdrawals={withdrawals.map((w) => ({ ...w, createdAt: w.createdAt.toISOString(), paidAt: w.paidAt?.toISOString() ?? null }))}
      ledger={ledger.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() }))}
      saveBankAction={saveSupplierBankAction}
      requestWithdrawalAction={requestSupplierWithdrawalAction}
    />
  );
}
