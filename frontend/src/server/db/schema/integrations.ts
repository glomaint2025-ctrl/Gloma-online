/**
 * Phase 8: External API connections (OnlineXco & partner stores) and outgoing webhook delivery logs.
 */
import { sql } from "drizzle-orm";
import { boolean, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { organizations, shops, users } from "./identity";

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const created = () => ts("created_at").notNull().defaultNow();
const updated = () => ts("updated_at").notNull().defaultNow();

/** Hashed API keys for OnlineXco and external store integrations. Plain key is shown once on creation. */
export const apiConnections = pgTable("api_connections", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  partner: text("partner").notNull().default("onlinexco"),
  shopId: uuid("shop_id").references(() => shops.id, { onDelete: "cascade" }),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }),
  keyPrefix: text("key_prefix").notNull(),
  keyHash: text("key_hash").notNull(),
  scopes: text("scopes").notNull().default("products:read,inventory:read,orders:write,tracking:read"),
  webhookUrl: text("webhook_url"),
  /** The webhook signing secret, encrypted (lib/seal.ts). The column name is from before webhooks were sent: it is not a hash. */
  webhookSecret: text("webhook_secret_hash"),
  active: boolean("active").notNull().default(true),
  lastUsedAt: ts("last_used_at"),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [
  uniqueIndex("api_connections_key_hash_uq").on(t.keyHash),
  index("api_connections_partner_idx").on(t.partner, t.active),
]);

/** Outgoing webhooks: waiting while next_attempt_at is set, done once delivered_at is set, given up when neither is. */
export const webhookDeliveries = pgTable("webhook_deliveries", {
  id: uuid("id").primaryKey().defaultRandom(),
  connectionId: uuid("connection_id").notNull().references(() => apiConnections.id, { onDelete: "cascade" }),
  event: text("event").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  httpStatus: integer("http_status"),
  error: text("error"),
  deliveredAt: ts("delivered_at"),
  createdAt: created(),
  attempts: integer("attempts").notNull().default(0),
  nextAttemptAt: ts("next_attempt_at"),
}, (t) => [
  index("webhook_deliveries_conn_idx").on(t.connectionId, t.createdAt),
  index("webhook_deliveries_due_idx").on(t.connectionId, t.nextAttemptAt).where(sql`${t.deliveredAt} IS NULL AND ${t.nextAttemptAt} IS NOT NULL`),
]);

/** What each partner was last told (order status, stock, prices), so only real changes are sent. */
export const webhookState = pgTable("webhook_state", {
  connectionId: uuid("connection_id").notNull().references(() => apiConnections.id, { onDelete: "cascade" }),
  key: text("key").notNull(), // "ready", "order:<id>", "stock:<variant id>" or "price:<variant id>"
  value: text("value").notNull(),
}, (t) => [primaryKey({ columns: [t.connectionId, t.key] })]);
