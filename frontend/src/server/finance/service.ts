/**
 * Phase 6: Finance service — real earnings ledger, Sri Lankan bank accounts, COD bank reconciliation,
 * dual-approved withdrawal workflow and platform financial reports.
 */
import { and, desc, eq, inArray, ne, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import {
  bankAccounts, fulfilmentGroups, ledgerEntries, orderEvents, orderFinancials,
  orderItems, orders, organizations, shops, users, withdrawalRequests,
} from "../db/schema";
import { audit, queueEmail, type Ctx } from "../auth/service";
import { BusinessError, need, needOrg, type Actor } from "../auth/actor";
import { assertShopAccess, hasPermission } from "../auth/rbac";
import { formatLkr } from "../lib/money";
import { openAccountNumber, sealAccountNumber, UNREADABLE } from "./bank-number";

export type AccountOwnerType = "shop" | "organization";

export type AccountBalances = {
  pendingCents: number;
  availableCents: number;
  holdCents: number;
  withdrawalRequestedCents: number;
  withdrawnCents: number;
};

export const MIN_WITHDRAWAL_CENTS = 100_000; // Rs. 1,000.00

export function assertOwnerAccess(actor: Actor, ownerType: AccountOwnerType, ownerId: string, mode: "read" | "write") {
  if (ownerType === "shop") {
    assertShopAccess(actor.grants, ownerId, mode === "write" ? "seller.payouts.request" : "seller.finance.read");
  } else {
    needOrg(actor, ownerId, "supplier.finance.read");
  }
}

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/**
 * Makes changes to one shop's or supplier's balance wait for each other until the transaction ends. Balances are sums over
 * the ledger, so anything that checks a balance and then spends it must take this lock first.
 * Lock order everywhere: the order, return case, dispute or withdrawal first, then the owner.
 */
export async function lockOwner(tx: Tx, ownerType: AccountOwnerType, ownerId: string) {
  const t = ownerType === "shop" ? shops : organizations;
  await tx.select({ id: t.id }).from(t).where(eq(t.id, ownerId)).for("no key update");
}

/** Pending (delivered, not yet bank-reconciled) + ledger balances for a reseller shop or supplier organisation. */
export async function getAccountBalances(db: Db, ownerType: AccountOwnerType, ownerId: string): Promise<AccountBalances> {
  const bucketRows = await db
    .select({
      bucket: ledgerEntries.bucket,
      total: sql<number>`coalesce(sum(${ledgerEntries.amountCents}), 0)::bigint`,
    })
    .from(ledgerEntries)
    .where(and(eq(ledgerEntries.ownerType, ownerType), eq(ledgerEntries.ownerId, ownerId)))
    .groupBy(ledgerEntries.bucket);

  const byBucket = new Map(bucketRows.map((r) => [r.bucket, Number(r.total)]));

  let pendingCents = 0;
  if (ownerType === "shop") {
    const [row] = await db
      .select({ total: sql<number>`coalesce(sum(${orderFinancials.sellerEstimatedCents}), 0)::bigint` })
      .from(orders)
      .innerJoin(orderFinancials, eq(orderFinancials.orderId, orders.id))
      .where(and(
        eq(orders.shopId, ownerId),
        eq(orders.status, "delivered"),
        ne(orders.paymentStatus, "cod_reconciled"),
      ));
    pendingCents = Math.max(0, Number(row?.total ?? 0));
  } else {
    const [row] = await db
      .select({ total: sql<number>`coalesce(sum(${orderItems.unitCostCents} * ${orderItems.qty}), 0)::bigint` })
      .from(orderItems)
      .innerJoin(fulfilmentGroups, eq(fulfilmentGroups.id, orderItems.groupId))
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(and(
        eq(fulfilmentGroups.organizationId, ownerId),
        eq(orders.status, "delivered"),
        ne(orders.paymentStatus, "cod_reconciled"),
      ));
    pendingCents = Math.max(0, Number(row?.total ?? 0));
  }

  return {
    pendingCents,
    availableCents: byBucket.get("available") ?? 0,
    holdCents: byBucket.get("hold") ?? 0,
    withdrawalRequestedCents: byBucket.get("withdrawal_requested") ?? 0,
    withdrawnCents: byBucket.get("withdrawn") ?? 0,
  };
}

export async function getBankAccount(db: Db, ownerType: AccountOwnerType, ownerId: string) {
  const [row] = await db
    .select()
    .from(bankAccounts)
    .where(and(eq(bankAccounts.ownerType, ownerType), eq(bankAccounts.ownerId, ownerId)));
  return row ? { ...row, accountNumber: openAccountNumber(row.accountNumber) } : null;
}

export async function saveBankAccount(
  db: Db,
  actor: Actor,
  ownerType: AccountOwnerType,
  ownerId: string,
  input: { bankName: string; branchName: string; accountName: string; accountNumber: string },
  ctx: Ctx,
) {
  assertOwnerAccess(actor, ownerType, ownerId, "write");
  const bankName = input.bankName.trim();
  const branchName = input.branchName.trim();
  const accountName = input.accountName.trim();
  const accountNumber = input.accountNumber.replace(/\s+/g, "").trim();
  if (bankName.length < 2) throw new BusinessError("Enter the bank name.", "invalid", "bankName");
  if (branchName.length < 2) throw new BusinessError("Enter the branch name.", "invalid", "branchName");
  if (accountName.length < 2) throw new BusinessError("Enter the account holder's name.", "invalid", "accountName");
  if (!/^[0-9A-Za-z-]{6,26}$/.test(accountNumber)) {
    throw new BusinessError("Enter a valid bank account number (6–26 characters).", "invalid", "accountNumber");
  }

  const sealed = sealAccountNumber(accountNumber);
  const now = ctx.now ?? new Date();
  const [saved] = await db
    .insert(bankAccounts)
    .values({ ownerType, ownerId, bankName, branchName, accountName, accountNumber: sealed, updatedBy: actor.userId, updatedAt: now })
    .onConflictDoUpdate({
      target: [bankAccounts.ownerType, bankAccounts.ownerId],
      set: { bankName, branchName, accountName, accountNumber: sealed, updatedBy: actor.userId, updatedAt: now },
    })
    .returning();

  await audit(db, ctx, "finance.bank_account_saved", {
    actor: actor.userId,
    targetType: ownerType,
    targetId: ownerId,
    metadata: { bankName, branchName, last4: accountNumber.slice(-4) },
  });
  return { ...saved, accountNumber };
}

/**
 * Finance Officer / Super Admin confirms that COD cash for a delivered order reached Gloma Online's bank account.
 * Marks the order `completed` + `cod_reconciled` and releases earnings into `available` balances.
 */
export async function reconcileDeliveredOrder(db: Db, actor: Actor, orderId: string, bankReference: string, ctx: Ctx) {
  need(actor, "finance.reconcile");
  const ref = bankReference.trim();
  if (ref.length < 2) throw new BusinessError("Enter the courier bank settlement reference.", "invalid", "bankReference");

  const now = ctx.now ?? new Date();
  return db.transaction(async (tx) => {
    // Locked, so confirming the same order twice at once pays the earnings only once: the second waits, then is refused.
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update");
    if (!order) throw new BusinessError("Order not found.", "not_found");
    if (order.paymentStatus === "cod_reconciled" || order.status === "completed") {
      throw new BusinessError("This order has already been reconciled.", "already_reconciled");
    }
    if (order.status !== "delivered") {
      throw new BusinessError("Only delivered orders can be reconciled.", "invalid_state");
    }

    const [fin] = await tx.select().from(orderFinancials).where(eq(orderFinancials.orderId, orderId));
    if (!fin) throw new BusinessError("Order financial snapshot is missing.", "invalid_state");

    const supplierTotals = await tx
      .select({
        organizationId: fulfilmentGroups.organizationId,
        amountCents: sql<number>`sum(${orderItems.unitCostCents} * ${orderItems.qty})::bigint`,
      })
      .from(orderItems)
      .innerJoin(fulfilmentGroups, eq(fulfilmentGroups.id, orderItems.groupId))
      .where(eq(orderItems.orderId, orderId))
      .groupBy(fulfilmentGroups.organizationId);

    // 1. Update order to completed & cod_reconciled
    await tx
      .update(orders)
      .set({ status: "completed", paymentStatus: "cod_reconciled", updatedAt: now })
      .where(eq(orders.id, orderId));

    await tx.insert(orderEvents).values({
      orderId,
      type: "cod_reconciled",
      fromStatus: "delivered",
      toStatus: "completed",
      actorUserId: actor.userId,
      note: `COD bank settlement confirmed (${ref})`,
      metadata: { bankReference: ref },
    });

    // 2. Credit reseller earnings (if shop order & positive)
    if (order.shopId && fin.sellerEstimatedCents > 0) {
      await tx.insert(ledgerEntries).values({
        ownerType: "shop",
        ownerId: order.shopId,
        bucket: "available",
        kind: "cod_reconciled",
        amountCents: fin.sellerEstimatedCents,
        orderId,
        note: `Order ${order.reference} settled (${ref})`,
        createdBy: actor.userId,
      });
    }

    // 3. Credit each supplier organisation
    for (const s of supplierTotals) {
      const amt = Number(s.amountCents);
      if (amt > 0) {
        await tx.insert(ledgerEntries).values({
          ownerType: "organization",
          ownerId: s.organizationId,
          bucket: "available",
          kind: "cod_reconciled",
          amountCents: amt,
          orderId,
          note: `Order ${order.reference} settled (${ref})`,
          createdBy: actor.userId,
        });
      }
    }

    // 4. Credit platform fee revenue
    const platformCents = fin.platformMarginCents + fin.retailMarginCents;
    if (platformCents > 0) {
      await tx.insert(ledgerEntries).values({
        ownerType: "platform",
        ownerId: null,
        bucket: "available",
        kind: "cod_reconciled",
        amountCents: platformCents,
        orderId,
        note: `Platform fee for ${order.reference} (${ref})`,
        createdBy: actor.userId,
      });
    }

    await audit(tx, ctx, "finance.cod_reconciled", {
      actor: actor.userId,
      targetType: "order",
      targetId: orderId,
      metadata: { reference: order.reference, bankReference: ref, sellerCents: fin.sellerEstimatedCents, platformCents },
    });
    return { orderId, reference: order.reference };
  });
}

/** Reseller or supplier requests a payout from their available balance. */
export async function requestWithdrawal(
  db: Db,
  actor: Actor,
  ownerType: AccountOwnerType,
  ownerId: string,
  amountCents: number,
  idempotencyKey: string,
  ctx: Ctx,
) {
  assertOwnerAccess(actor, ownerType, ownerId, "write");
  if (!Number.isInteger(amountCents) || amountCents < MIN_WITHDRAWAL_CENTS) {
    throw new BusinessError(`Minimum withdrawal is ${formatLkr(MIN_WITHDRAWAL_CENTS)}.`, "invalid", "amount");
  }
  const key = idempotencyKey.trim();
  if (!key) throw new BusinessError("Missing request key.", "invalid");

  return db.transaction(async (tx) => {
    await lockOwner(tx, ownerType, ownerId); // two requests at once can't both spend the same balance
    const [existing] = await tx.select().from(withdrawalRequests).where(eq(withdrawalRequests.idempotencyKey, key));
    if (existing) {
      if (existing.ownerType !== ownerType || existing.ownerId !== ownerId) throw new BusinessError("Refresh the page and try again.", "invalid");
      return existing;
    }

    const bank = await getBankAccount(tx, ownerType, ownerId);
    if (!bank) throw new BusinessError("Save your bank account details before requesting a withdrawal.", "no_bank");
    if (bank.accountNumber === UNREADABLE) throw new BusinessError("Save your bank account details again before requesting a withdrawal.", "no_bank");

    const balances = await getAccountBalances(tx, ownerType, ownerId);
    if (balances.availableCents < amountCents) {
      throw new BusinessError(
        `You can withdraw up to ${formatLkr(Math.max(0, balances.availableCents))} right now.`,
        "insufficient_balance",
        "amount",
      );
    }

    const [req] = await tx
      .insert(withdrawalRequests)
      .values({
        ownerType,
        ownerId,
        bankAccountId: bank.id,
        amountCents,
        status: "pending_review",
        idempotencyKey: key,
        requestedBy: actor.userId,
      })
      .returning();

    await tx.insert(ledgerEntries).values([
      {
        ownerType,
        ownerId,
        bucket: "available",
        kind: "withdrawal_request",
        amountCents: -amountCents,
        withdrawalId: req.id,
        note: "Withdrawal requested",
        createdBy: actor.userId,
      },
      {
        ownerType,
        ownerId,
        bucket: "withdrawal_requested",
        kind: "withdrawal_request",
        amountCents,
        withdrawalId: req.id,
        note: "Pending finance review",
        createdBy: actor.userId,
      },
    ]);

    await audit(tx, ctx, "finance.withdrawal_requested", {
      actor: actor.userId,
      targetType: "withdrawal",
      targetId: req.id,
      metadata: { ownerType, ownerId, amountCents },
    });
    return req;
  });
}

/** Step 1 of 2-step withdrawal approval: Finance Officer reviews and verifies the request. */
export async function reviewWithdrawal(db: Db, actor: Actor, withdrawalId: string, ctx: Ctx) {
  if (!hasPermission(actor.grants, "finance.reconcile") && !hasPermission(actor.grants, "payouts.approve")) {
    need(actor, "payouts.approve");
  }
  const now = ctx.now ?? new Date();
  await db.transaction(async (tx) => {
    const [row] = await tx.select().from(withdrawalRequests).where(eq(withdrawalRequests.id, withdrawalId)).for("update");
    if (!row) throw new BusinessError("Withdrawal request not found.", "not_found");
    if (row.status !== "pending_review") throw new BusinessError("This withdrawal is not waiting for review.", "invalid_state");

    await tx
      .update(withdrawalRequests)
      .set({ status: "reviewed", reviewedBy: actor.userId, reviewedAt: now, updatedAt: now })
      .where(eq(withdrawalRequests.id, withdrawalId));

    await audit(tx, ctx, "finance.withdrawal_reviewed", {
      actor: actor.userId,
      targetType: "withdrawal",
      targetId: withdrawalId,
      metadata: { amountCents: row.amountCents },
    });
  });
}

/** Step 2 of 2-step withdrawal approval: Second authorized officer approves and records bank transfer reference. */
export async function approveAndPayWithdrawal(db: Db, actor: Actor, withdrawalId: string, bankReference: string, ctx: Ctx) {
  need(actor, "payouts.execute");
  const ref = bankReference.trim();
  if (ref.length < 2) throw new BusinessError("Enter the bank transfer reference number.", "invalid", "bankReference");

  const now = ctx.now ?? new Date();
  const result = await db.transaction(async (tx) => {
    const [row] = await tx.select().from(withdrawalRequests).where(eq(withdrawalRequests.id, withdrawalId)).for("update");
    if (!row) throw new BusinessError("Withdrawal request not found.", "not_found");
    if (row.status !== "reviewed") {
      throw new BusinessError("A Finance Officer must review this withdrawal first.", "invalid_state");
    }

    const [bank] = await tx.select({ accountNumber: bankAccounts.accountNumber }).from(bankAccounts).where(eq(bankAccounts.id, row.bankAccountId));
    if (!bank || openAccountNumber(bank.accountNumber) === UNREADABLE) {
      throw new BusinessError("The bank account number can't be read. Ask the owner to save it again before paying.", "no_bank");
    }

    // Enforce dual-approval when more than one active finance/super-admin approver exists.
    let soloOverride = false;
    if (row.reviewedBy === actor.userId) {
      const [{ count }] = await tx.execute<{ count: number }>(sql`
        SELECT count(DISTINCT ur.user_id)::int AS count
        FROM user_roles ur
        JOIN users u ON u.id = ur.user_id
        WHERE ur.role IN ('super_admin', 'finance_officer') AND u.status = 'active'
      `).then((r) => r.rows);
      if (Number(count) > 1) {
        throw new BusinessError(
          "Dual approval required: a second authorized officer must approve and pay this withdrawal.",
          "dual_approval",
        );
      }
      soloOverride = true;
    }

    await tx
      .update(withdrawalRequests)
      .set({
        status: "paid",
        approvedBy: actor.userId,
        approvedAt: now,
        paidAt: now,
        bankReference: ref,
        updatedAt: now,
      })
      .where(eq(withdrawalRequests.id, withdrawalId));

    await tx.insert(ledgerEntries).values([
      {
        ownerType: row.ownerType,
        ownerId: row.ownerId,
        bucket: "withdrawal_requested",
        kind: "withdrawal_paid",
        amountCents: -row.amountCents,
        withdrawalId: row.id,
        note: `Bank transfer ${ref}`,
        createdBy: actor.userId,
      },
      {
        ownerType: row.ownerType,
        ownerId: row.ownerId,
        bucket: "withdrawn",
        kind: "withdrawal_paid",
        amountCents: row.amountCents,
        withdrawalId: row.id,
        note: `Bank transfer ${ref}`,
        createdBy: actor.userId,
      },
    ]);

    await audit(tx, ctx, "finance.withdrawal_paid", {
      actor: actor.userId,
      targetType: "withdrawal",
      targetId: withdrawalId,
      metadata: { amountCents: row.amountCents, bankReference: ref, soloOverride },
    });
    return row;
  });

  const [requester] = await db.select({ email: users.email, fullName: users.fullName }).from(users).where(eq(users.id, result.requestedBy));
  if (requester) {
    await queueEmail(db, {
      to: requester.email,
      template: "withdrawal_paid",
      subject: `Gloma Online payout sent: ${formatLkr(result.amountCents)}`,
      body: `Hello ${requester.fullName},\n\nYour withdrawal of ${formatLkr(result.amountCents)} has been transferred to your bank account.\nBank reference: ${ref}\n\nThank you,\nGloma Online Finance`,
    });
  }
}

export async function rejectWithdrawal(db: Db, actor: Actor, withdrawalId: string, reason: string, ctx: Ctx) {
  need(actor, "payouts.approve");
  const cleanReason = reason.trim();
  if (cleanReason.length < 3) throw new BusinessError("Enter a reason for rejecting this withdrawal.", "invalid", "reason");

  const now = ctx.now ?? new Date();
  const result = await db.transaction(async (tx) => {
    const [row] = await tx.select().from(withdrawalRequests).where(eq(withdrawalRequests.id, withdrawalId)).for("update");
    if (!row) throw new BusinessError("Withdrawal request not found.", "not_found");
    if (row.status !== "pending_review" && row.status !== "reviewed") {
      throw new BusinessError("Only pending or reviewed withdrawals can be rejected.", "invalid_state");
    }

    await tx
      .update(withdrawalRequests)
      .set({ status: "rejected", rejectedBy: actor.userId, rejectedAt: now, rejectionReason: cleanReason, updatedAt: now })
      .where(eq(withdrawalRequests.id, withdrawalId));

    await tx.insert(ledgerEntries).values([
      {
        ownerType: row.ownerType,
        ownerId: row.ownerId,
        bucket: "withdrawal_requested",
        kind: "withdrawal_rejected",
        amountCents: -row.amountCents,
        withdrawalId: row.id,
        note: `Rejected: ${cleanReason}`,
        createdBy: actor.userId,
      },
      {
        ownerType: row.ownerType,
        ownerId: row.ownerId,
        bucket: "available",
        kind: "withdrawal_rejected",
        amountCents: row.amountCents,
        withdrawalId: row.id,
        note: `Returned to available (${cleanReason})`,
        createdBy: actor.userId,
      },
    ]);

    await audit(tx, ctx, "finance.withdrawal_rejected", {
      actor: actor.userId,
      targetType: "withdrawal",
      targetId: withdrawalId,
      metadata: { amountCents: row.amountCents, reason: cleanReason },
    });
    return row;
  });

  const [requester] = await db.select({ email: users.email, fullName: users.fullName }).from(users).where(eq(users.id, result.requestedBy));
  if (requester) {
    await queueEmail(db, {
      to: requester.email,
      template: "withdrawal_rejected",
      subject: `Gloma Online withdrawal returned: ${formatLkr(result.amountCents)}`,
      body: `Hello ${requester.fullName},\n\nYour withdrawal request of ${formatLkr(result.amountCents)} was not approved.\nReason: ${cleanReason}\n\nThe full amount has been returned to your available balance.\n\nGloma Online Finance`,
    });
  }
}

export async function listOwnerWithdrawals(db: Db, ownerType: AccountOwnerType, ownerId: string) {
  const rows = await db
    .select({
      id: withdrawalRequests.id,
      amountCents: withdrawalRequests.amountCents,
      status: withdrawalRequests.status,
      bankReference: withdrawalRequests.bankReference,
      rejectionReason: withdrawalRequests.rejectionReason,
      createdAt: withdrawalRequests.createdAt,
      paidAt: withdrawalRequests.paidAt,
      bankName: bankAccounts.bankName,
      accountNumber: bankAccounts.accountNumber,
    })
    .from(withdrawalRequests)
    .innerJoin(bankAccounts, eq(bankAccounts.id, withdrawalRequests.bankAccountId))
    .where(and(eq(withdrawalRequests.ownerType, ownerType), eq(withdrawalRequests.ownerId, ownerId)))
    .orderBy(desc(withdrawalRequests.createdAt))
    .limit(50);
  return rows.map((r) => ({ ...r, accountNumber: openAccountNumber(r.accountNumber).slice(-4) })); // the last four digits are all the page shows
}

export async function listOwnerLedger(db: Db, ownerType: AccountOwnerType, ownerId: string) {
  return db
    .select({
      id: ledgerEntries.id,
      bucket: ledgerEntries.bucket,
      kind: ledgerEntries.kind,
      amountCents: ledgerEntries.amountCents,
      note: ledgerEntries.note,
      createdAt: ledgerEntries.createdAt,
    })
    .from(ledgerEntries)
    .where(and(eq(ledgerEntries.ownerType, ownerType), eq(ledgerEntries.ownerId, ownerId)))
    .orderBy(desc(ledgerEntries.createdAt))
    .limit(50);
}

/** Summary-only finance metrics for the staff overview. */
export async function getAdminFinanceSummary(db: Db) {
  const [[summary], [platformRev], [wdTotals]] = await Promise.all([
    db
      .select({
        deliveredCount: sql<number>`count(*) filter (where ${orders.status} = 'delivered' and ${orders.paymentStatus} <> 'cod_reconciled')::int`,
        deliveredCodCents: sql<number>`coalesce(sum(${orders.codAmountCents}) filter (where ${orders.status} = 'delivered' and ${orders.paymentStatus} <> 'cod_reconciled'), 0)::bigint`,
        reconciledCount: sql<number>`count(*) filter (where ${orders.paymentStatus} = 'cod_reconciled')::int`,
        reconciledSalesCents: sql<number>`coalesce(sum(${orders.totalCents}) filter (where ${orders.paymentStatus} = 'cod_reconciled'), 0)::bigint`,
      })
      .from(orders),
    db
      .select({
        totalCents: sql<number>`coalesce(sum(${ledgerEntries.amountCents}), 0)::bigint`,
      })
      .from(ledgerEntries)
      .where(and(eq(ledgerEntries.ownerType, "platform"), eq(ledgerEntries.bucket, "available"))),
    db
      .select({
        openCount: sql<number>`count(*) filter (where ${withdrawalRequests.status} in ('pending_review', 'reviewed'))::int`,
        openCents: sql<number>`coalesce(sum(${withdrawalRequests.amountCents}) filter (where ${withdrawalRequests.status} in ('pending_review', 'reviewed')), 0)::bigint`,
        paidCents: sql<number>`coalesce(sum(${withdrawalRequests.amountCents}) filter (where ${withdrawalRequests.status} = 'paid'), 0)::bigint`,
      })
      .from(withdrawalRequests),
  ]);
  return {
    deliveredCount: Number(summary?.deliveredCount ?? 0),
    deliveredCodCents: Number(summary?.deliveredCodCents ?? 0),
    reconciledCount: Number(summary?.reconciledCount ?? 0),
    reconciledSalesCents: Number(summary?.reconciledSalesCents ?? 0),
    platformRevenueCents: Number(platformRev?.totalCents ?? 0),
    openWithdrawalsCount: Number(wdTotals?.openCount ?? 0),
    openWithdrawalsCents: Number(wdTotals?.openCents ?? 0),
    paidWithdrawalsCents: Number(wdTotals?.paidCents ?? 0),
  };
}

/** Platform-wide financial dashboard data for Finance Officer / Super Admin. */
export async function getAdminFinanceData(db: Db) {
  const summary = await getAdminFinanceSummary(db);
  const awaitingReconciliation = await db
    .select({
      id: orders.id,
      reference: orders.reference,
      customerName: orders.customerName,
      totalCents: orders.totalCents,
      codAmountCents: orders.codAmountCents,
      updatedAt: orders.updatedAt,
      sellerEstimatedCents: orderFinancials.sellerEstimatedCents,
      supplierCostCents: orderFinancials.supplierCostCents,
      platformMarginCents: orderFinancials.platformMarginCents,
    })
    .from(orders)
    .innerJoin(orderFinancials, eq(orderFinancials.orderId, orders.id))
    .where(and(eq(orders.status, "delivered"), ne(orders.paymentStatus, "cod_reconciled")))
    .orderBy(desc(orders.updatedAt))
    .limit(50);

  const withdrawals = await db
    .select({
      id: withdrawalRequests.id,
      ownerType: withdrawalRequests.ownerType,
      ownerId: withdrawalRequests.ownerId,
      amountCents: withdrawalRequests.amountCents,
      status: withdrawalRequests.status,
      bankReference: withdrawalRequests.bankReference,
      rejectionReason: withdrawalRequests.rejectionReason,
      reviewedBy: withdrawalRequests.reviewedBy,
      createdAt: withdrawalRequests.createdAt,
      paidAt: withdrawalRequests.paidAt,
      bankName: bankAccounts.bankName,
      branchName: bankAccounts.branchName,
      accountName: bankAccounts.accountName,
      accountNumber: bankAccounts.accountNumber,
      requesterName: users.fullName,
      requesterEmail: users.email,
    })
    .from(withdrawalRequests)
    .innerJoin(bankAccounts, eq(bankAccounts.id, withdrawalRequests.bankAccountId))
    .innerJoin(users, eq(users.id, withdrawalRequests.requestedBy))
    .orderBy(desc(withdrawalRequests.createdAt))
    .limit(60);

  const shopIds = withdrawals.filter((w) => w.ownerType === "shop").map((w) => w.ownerId);
  const orgIds = withdrawals.filter((w) => w.ownerType === "organization").map((w) => w.ownerId);
  const shopMap = new Map(
    shopIds.length ? (await db.select({ id: shops.id, name: shops.name }).from(shops).where(inArray(shops.id, shopIds))).map((s) => [s.id, s.name]) : [],
  );
  const orgMap = new Map(
    orgIds.length ? (await db.select({ id: organizations.id, name: organizations.name }).from(organizations).where(inArray(organizations.id, orgIds))).map((o) => [o.id, o.name]) : [],
  );

  return {
    summary,
    awaitingReconciliation,
    withdrawals: withdrawals.map((w) => ({
      ...w,
      accountNumber: openAccountNumber(w.accountNumber),
      ownerName: w.ownerType === "shop" ? (shopMap.get(w.ownerId) ?? "Reseller shop") : (orgMap.get(w.ownerId) ?? "Supplier"),
    })),
  };
}
