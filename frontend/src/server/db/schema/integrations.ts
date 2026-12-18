/**
 * Phase 8: External API connections (OnlineXco & partner stores) and outgoing webhook delivery logs.
 */
import { boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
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
  webhookSecretHash: text("webhook_secret_hash"),
  active: boolean("active").notNull().default(true),
  lastUsedAt: ts("last_used_at"),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [
  uniqueIndex("api_connections_key_hash_uq").on(t.keyHash),
  index("api_connections_partner_idx").on(t.partner, t.active),
]);

/** Outgoing webhook delivery log for OnlineXco / partner stores. */
export const webhookDeliveries = pgTable("webhook_deliveries", {
  id: uuid("id").primaryKey().defaultRandom(),
  connectionId: uuid("connection_id").notNull().references(() => apiConnections.id, { onDelete: "cascade" }),
  event: text("event").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  httpStatus: integer("http_status"),
  error: text("error"),
  deliveredAt: ts("delivered_at"),
  createdAt: created(),
}, (t) => [
  index("webhook_deliveries_conn_idx").on(t.connectionId, t.createdAt),
]);
