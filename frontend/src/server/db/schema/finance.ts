/**
 * Phase 6: Finance, bank accounts, append-only earnings ledger, COD reconciliation and dual-approved withdrawals.
 * All money values are integer cents (LKR × 100).
 */
import { sql } from "drizzle-orm";
import { bigint, check, index, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { users } from "./identity";
import { orders } from "./orders";

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const cents = (name: string) => bigint(name, { mode: "number" });
const created = () => ts("created_at").notNull().defaultNow();
const updated = () => ts("updated_at").notNull().defaultNow();

export const financeOwnerType = pgEnum("finance_owner_type", ["shop", "organization", "platform"]);
export const ledgerBucket = pgEnum("ledger_bucket", ["pending", "available", "hold", "withdrawal_requested", "withdrawn"]);
export const ledgerKind = pgEnum("ledger_kind", [
  "cod_reconciled", "hold_placed", "hold_released", "return_deduction",
  "withdrawal_request", "withdrawal_paid", "withdrawal_rejected", "adjustment",
  "order_payment", "order_refund", // a reseller paying for an order from their earnings, and getting it back if it's cancelled
]);
export const withdrawalStatus = pgEnum("withdrawal_status", ["pending_review", "reviewed", "paid", "rejected"]);

/** Bank account for a reseller shop or supplier organisation. */
export const bankAccounts = pgTable("bank_accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerType: financeOwnerType("owner_type").notNull(),
  ownerId: uuid("owner_id").notNull(),
  bankName: text("bank_name").notNull(),
  branchName: text("branch_name").notNull(),
  accountName: text("account_name").notNull(),
  accountNumber: text("account_number").notNull(),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [
  uniqueIndex("bank_accounts_owner_uq").on(t.ownerType, t.ownerId),
  check("bank_accounts_owner_type_ck", sql`${t.ownerType} IN ('shop', 'organization')`),
]);

/** Withdrawal requests from resellers and suppliers, with 2-person Finance review + approval. */
export const withdrawalRequests = pgTable("withdrawal_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerType: financeOwnerType("owner_type").notNull(),
  ownerId: uuid("owner_id").notNull(),
  bankAccountId: uuid("bank_account_id").notNull().references(() => bankAccounts.id, { onDelete: "restrict" }),
  amountCents: cents("amount_cents").notNull(),
  status: withdrawalStatus("status").notNull().default("pending_review"),
  idempotencyKey: text("idempotency_key").notNull(),
  requestedBy: uuid("requested_by").notNull().references(() => users.id, { onDelete: "restrict" }),
  reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "restrict" }),
  reviewedAt: ts("reviewed_at"),
  approvedBy: uuid("approved_by").references(() => users.id, { onDelete: "restrict" }),
  approvedAt: ts("approved_at"),
  paidAt: ts("paid_at"),
  bankReference: text("bank_reference"),
  rejectedBy: uuid("rejected_by").references(() => users.id, { onDelete: "restrict" }),
  rejectedAt: ts("rejected_at"),
  rejectionReason: text("rejection_reason"),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [
  uniqueIndex("withdrawal_requests_idem_uq").on(t.idempotencyKey),
  index("withdrawal_requests_owner_idx").on(t.ownerType, t.ownerId, t.createdAt),
  index("withdrawal_requests_status_idx").on(t.status, t.createdAt),
  check("withdrawal_requests_amount_ck", sql`${t.amountCents} > 0`),
  check("withdrawal_requests_owner_ck", sql`${t.ownerType} IN ('shop', 'organization')`),
]);

/** Append-only financial ledger tracking every balance bucket change. */
export const ledgerEntries = pgTable("ledger_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerType: financeOwnerType("owner_type").notNull(),
  ownerId: uuid("owner_id"),
  bucket: ledgerBucket("bucket").notNull(),
  kind: ledgerKind("kind").notNull(),
  amountCents: cents("amount_cents").notNull(),
  orderId: uuid("order_id").references(() => orders.id, { onDelete: "restrict" }),
  withdrawalId: uuid("withdrawal_id").references(() => withdrawalRequests.id, { onDelete: "restrict" }),
  note: text("note"),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: created(),
}, (t) => [
  index("ledger_entries_owner_idx").on(t.ownerType, t.ownerId, t.createdAt),
  index("ledger_entries_order_idx").on(t.orderId),
  check("ledger_entries_nonzero_ck", sql`${t.amountCents} <> 0`),
]);
