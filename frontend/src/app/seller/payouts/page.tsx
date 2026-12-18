import type { Metadata } from "next";
import AccountPayoutsView from "@/components/finance/AccountPayoutsView";
import { requirePermission } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { getAccountBalances, getBankAccount, listOwnerLedger, listOwnerWithdrawals } from "@/server/finance/service";
import { requestSellerWithdrawalAction, saveSellerBankAction } from "@/server/finance/actions";

export const metadata: Metadata = { title: "Earnings & Withdrawals" };
export const dynamic = "force-dynamic";

export default async function SellerPayoutsPage() {
  const auth = await requirePermission("seller.finance.read", "/seller/payouts");
  const shopId = auth.grants.find((g) => g.role === "seller" && g.shopId)?.shopId;
  if (!shopId) {
    return <p style={{ padding: "2rem" }}>No shop is linked to this account yet.</p>;
  }
  const db = await getDb();
  const [balances, bank, withdrawals, ledger] = await Promise.all([
    getAccountBalances(db, "shop", shopId),
    getBankAccount(db, "shop", shopId),
    listOwnerWithdrawals(db, "shop", shopId),
    listOwnerLedger(db, "shop", shopId),
  ]);

  return (
    <AccountPayoutsView
      title="Earnings & Withdrawals"
      subtitle="Delivered COD orders move from Pending to Available once Gloma Online confirms bank settlement from the courier."
      balances={balances}
      bank={bank ? { bankName: bank.bankName, branchName: bank.branchName, accountName: bank.accountName, accountNumber: bank.accountNumber } : null}
      withdrawals={withdrawals.map((w) => ({ ...w, createdAt: w.createdAt.toISOString(), paidAt: w.paidAt?.toISOString() ?? null }))}
      ledger={ledger.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() }))}
      saveBankAction={saveSellerBankAction}
      requestWithdrawalAction={requestSellerWithdrawalAction}
    />
  );
}
