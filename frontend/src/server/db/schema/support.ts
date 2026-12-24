/** Help messages (Admin > Help messages) and the chat between resellers and staff (Admin > Messages). */
import { sql } from "drizzle-orm";
import { bigserial, boolean, check, index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { products } from "./catalog";
import { shops, users } from "./identity";

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const helpMessages = pgTable("help_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  ref: text("ref").notNull().unique(), // HLP-…, told to the sender
  area: text("area").$type<"Customer" | "Reseller" | "Supplier">().notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }), // customers write without an account
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  place: text("place"), // the shop or business they wrote from
  topic: text("topic").notNull(),
  subject: text("subject").notNull(),
  message: text("message").notNull(),
  orderRef: text("order_ref"),
  doneAt: ts("done_at"),
  doneBy: uuid("done_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: ts("created_at").notNull().defaultNow(),
}, (t) => [
  index("help_messages_created_idx").on(t.createdAt),
  index("help_messages_done_idx").on(t.doneAt),
  check("help_messages_area_ck", sql`${t.area} IN ('Customer', 'Reseller', 'Supplier')`),
  check("help_messages_contact_ck", sql`${t.email} IS NOT NULL OR ${t.phone} IS NOT NULL`),
]);

/** One conversation per shop and product between a reseller and Gloma Online staff. The unread numbers are for the other side. */
export const chats = pgTable("chats", {
  id: uuid("id").primaryKey().defaultRandom(),
  shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
  productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  lastText: text("last_text").notNull().default(""),
  lastFromStaff: boolean("last_from_staff").notNull().default(false),
  lastAt: ts("last_at").notNull().defaultNow(),
  staffUnread: integer("staff_unread").notNull().default(0),
  shopUnread: integer("shop_unread").notNull().default(0),
  createdAt: ts("created_at").notNull().defaultNow(),
}, (t) => [
  uniqueIndex("chats_shop_product_uq").on(t.shopId, t.productId),
  index("chats_last_idx").on(t.lastAt),
]);

export const chatMessages = pgTable("chat_messages", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  chatId: uuid("chat_id").notNull().references(() => chats.id, { onDelete: "cascade" }),
  fromStaff: boolean("from_staff").notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  body: text("body").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
}, (t) => [
  index("chat_messages_chat_idx").on(t.chatId, t.id),
  check("chat_messages_body_ck", sql`char_length(${t.body}) BETWEEN 1 AND 1000`),
]);
