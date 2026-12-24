import { afterAll, beforeAll, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { testDb } from "../support/db";
import type { Db } from "@/server/db/open";
import { chats, organizations, products, userRoles, users } from "@/server/db/schema";
import type { Role } from "@/server/auth/rbac";
import type { Actor } from "@/server/auth/actor";
import { grantsOf, registerSeller } from "@/server/auth/service";
import { registerSupplier } from "@/server/supplier/service";
import { answerReseller, askGloma, CHAT_PER_TEN_MIN, shopChat, shopChats, shopUnreadChats, staffChat, staffChats, staffUnreadChats } from "@/server/support/chat";

const ctx = { ip: "127.0.0.1", userAgent: "test" };
let db: Db, close: () => Promise<void>, staff: Actor, supplier: Actor, product: string, hidden: string;
const actor = async (userId: string): Promise<Actor> => ({ userId, grants: await grantsOf(db, userId) });
const seller = async (k: string) => {
  const r = await registerSeller(db, { fullName: `Res ${k}`, email: `${k}@chat.test`, phone: "0771234567", password: "seller pass 1", shopName: `Chat Shop ${k}`, acceptTerms: true }, ctx, { autoApprove: true, appUrl: "http://x.test" });
  if (!r.ok) throw new Error(r.error);
  return { shop: r.value.shopId, me: await actor(r.value.userId) };
};
let a: Awaited<ReturnType<typeof seller>>, b: typeof a;

beforeAll(async () => {
  ({ db, close } = await testDb());
  const [u] = await db.insert(users).values({ email: "staff@chat.test", fullName: "Staff", status: "active" }).returning();
  await db.insert(userRoles).values({ userId: u.id, role: "support_officer" as Role });
  staff = await actor(u.id);
  const s = await registerSupplier(db, { fullName: "Sup", email: "sup@chat.test", phone: "0771234567", password: "supplier pass 1", businessName: "Secret Traders", district: "Colombo", address: "1 Main St", acceptTerms: true }, ctx, { appUrl: "http://x.test" });
  await db.update(organizations).set({ status: "approved" }).where(eq(organizations.id, s.organizationId));
  supplier = await actor(s.userId);
  const add = async (name: string, status: "approved" | "draft") => (await db.insert(products).values({ organizationId: s.organizationId, name, slug: name.toLowerCase(), status, createdBy: s.userId }).returning())[0].id;
  product = await add("Bag", "approved"); hidden = await add("Lamp", "draft");
  a = await seller("a"); b = await seller("b");
}, 60_000);
afterAll(() => close());

it("carries messages between a reseller and staff, with unread numbers for each side", async () => {
  await askGloma(db, a.me, a.shop, product, "  Is it in stock?  ", ctx);
  await askGloma(db, a.me, a.shop, product, "In black?", ctx);
  expect(await staffUnreadChats(db)).toBe(1);
  const [row] = await staffChats(db, staff);
  expect(row).toMatchObject({ shop: "Chat Shop a", product: "Bag", unread: 2, lastText: "In black?" });
  const open = await staffChat(db, staff, row.id);
  expect(open!.lines.map((l) => [l.staff, l.text])).toEqual([[false, "Is it in stock?"], [false, "In black?"]]);
  expect(await staffUnreadChats(db)).toBe(0);

  await answerReseller(db, staff, row.id, "Yes, 14 pieces.", ctx);
  expect(await shopUnreadChats(db, a.shop)).toBe(1);
  const mine = await shopChats(db, a.me, a.shop);
  expect(mine[0]).toMatchObject({ name: "Bag", onSale: true, unread: 1, lastFromStaff: true });
  expect(JSON.stringify(mine)).not.toContain("Secret");
  expect((await shopChat(db, a.me, a.shop, product)).at(-1)).toMatchObject({ staff: true, text: "Yes, 14 pieces." });
  expect(await shopUnreadChats(db, a.shop)).toBe(0);
});

it("keeps each shop's conversation to itself and to staff", async () => {
  const [{ id }] = await db.select().from(chats);
  expect(await shopChat(db, b.me, b.shop, product)).toEqual([]);
  for (const other of [b.me, supplier]) {
    await expect(shopChat(db, other, a.shop, product)).rejects.toThrow();
    await expect(shopChats(db, other, a.shop)).rejects.toThrow();
    await expect(askGloma(db, other, a.shop, product, "Hi", ctx)).rejects.toThrow();
    await expect(staffChat(db, other, id)).rejects.toThrow();
    await expect(staffChats(db, other)).rejects.toThrow();
    await expect(answerReseller(db, other, id, "Hi", ctx)).rejects.toThrow();
  }
});

it("refuses empty or long messages, products not on sale, and floods", async () => {
  await expect(askGloma(db, b.me, b.shop, product, "  \n ", ctx)).rejects.toThrow(/Write a message/);
  await expect(askGloma(db, b.me, b.shop, product, "x".repeat(1001), ctx)).rejects.toThrow(/too long/);
  await expect(askGloma(db, b.me, b.shop, hidden, "Hi", ctx)).rejects.toThrow(/not found/);
  const now = new Date("2027-01-01T00:00:00Z");
  for (let i = 0; i < CHAT_PER_TEN_MIN; i++) await askGloma(db, b.me, b.shop, product, `m${i}`, { ...ctx, now });
  await expect(askGloma(db, b.me, b.shop, product, "one more", { ...ctx, now })).rejects.toThrow(/many messages/);
  // A product taken off sale: the conversation already open goes on.
  await db.update(products).set({ status: "archived" }).where(eq(products.id, product));
  expect((await askGloma(db, a.me, a.shop, product, "Still there?", ctx)).at(-1)?.text).toBe("Still there?");
  expect((await shopChats(db, a.me, a.shop))[0].onSale).toBe(false);
});
