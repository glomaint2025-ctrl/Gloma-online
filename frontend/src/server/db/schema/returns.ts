/**
 * Phase 7: Returns management (warehouse receipt, inspection before restock, damaged stock, return charges, refunds)
 * and platform dispute management.
 */
import { sql } from "drizzle-orm";
import { bigint, check, index, integer, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { organizations, shops, users } from "./identity";
import { warehouses } from "./catalog";
import { orders } from "./orders";

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const cents = (name: string) => bigint(name, { mode: "number" });
const created = () => ts("created_at").notNull().defaultNow();
const updated = () => ts("updated_at").notNull().defaultNow();

export const returnReason = pgEnum("return_reason", [
  "delivery_failed", "customer_refused", "damaged", "wrong_item", "other",
]);
export const returnStatus = pgEnum("return_status", [
  "returning", "received_at_warehouse", "inspected_restocked", "inspected_damaged", "refunded",
]);
export const inspectionOutcome = pgEnum("inspection_outcome", ["good", "damaged", "partial"]);
export const disputeStatus = pgEnum("dispute_status", ["open", "investigating", "resolved", "closed"]);

/** Tracks returned parcels from courier failure/refusal through warehouse receipt and inspection before restocking. */
export const returnCases = pgTable("return_cases", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "restrict" }),
  warehouseId: uuid("warehouse_id").references(() => warehouses.id, { onDelete: "restrict" }),
  reason: returnReason("reason").notNull(),
  status: returnStatus("status").notNull().default("returning"),
  inspectionOutcome: inspectionOutcome("inspection_outcome"),
  inspectionNotes: text("inspection_notes"),
  restockedQty: integer("restocked_qty").notNull().default(0),
  damagedQty: integer("damaged_qty").notNull().default(0),
  returnDeliveryChargeCents: cents("return_delivery_charge_cents").notNull().default(0),
  refundCents: cents("refund_cents").notNull().default(0),
  createdBy: uuid("created_by").notNull().references(() => users.id, { onDelete: "restrict" }),
  receivedBy: uuid("received_by").references(() => users.id, { onDelete: "restrict" }),
  receivedAt: ts("received_at"),
  inspectedBy: uuid("inspected_by").references(() => users.id, { onDelete: "restrict" }),
  inspectedAt: ts("inspected_at"),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [
  uniqueIndex("return_cases_order_uq").on(t.orderId),
  index("return_cases_status_idx").on(t.status, t.createdAt),
  check("return_cases_nonneg_ck", sql`${t.restockedQty} >= 0 AND ${t.damagedQty} >= 0 AND ${t.returnDeliveryChargeCents} >= 0 AND ${t.refundCents} >= 0`),
]);

/** Order or financial disputes handled by Operations Manager / Super Admin. */
export const disputes = pgTable("disputes", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").references(() => orders.id, { onDelete: "restrict" }),
  shopId: uuid("shop_id").references(() => shops.id, { onDelete: "restrict" }),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "restrict" }),
  subject: text("subject").notNull(),
  description: text("description").notNull(),
  status: disputeStatus("status").notNull().default("open"),
  holdCents: cents("hold_cents").notNull().default(0),
  raisedBy: uuid("raised_by").notNull().references(() => users.id, { onDelete: "restrict" }),
  resolution: text("resolution"),
  resolvedBy: uuid("resolved_by").references(() => users.id, { onDelete: "restrict" }),
  resolvedAt: ts("resolved_at"),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [
  index("disputes_status_idx").on(t.status, t.createdAt),
  check("disputes_hold_nonneg_ck", sql`${t.holdCents} >= 0`),
]);
