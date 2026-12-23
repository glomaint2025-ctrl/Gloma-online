/** Help messages from customers, resellers and suppliers, answered by staff in Admin > Help messages. */
import { sql } from "drizzle-orm";
import { check, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { users } from "./identity";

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
