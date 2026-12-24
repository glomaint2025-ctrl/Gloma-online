/**
 * Reseller ↔ Gloma Online chat: one conversation per shop and product, answered by staff.
 * Suppliers have no part in it, and nothing here tells a reseller who supplies a product.
 */
import { and, desc, eq, sql } from "drizzle-orm";
import type { Db } from "../db/open";
import { chatMessages, chats, productImages, products, shops } from "../db/schema";
import { rateLimit, type Ctx } from "../auth/service";
import { AccessDenied } from "../auth/rbac";
import { BusinessError, need, type Actor } from "../auth/actor";

export const CHAT_MAX = 1000;
/** A reseller can send this many messages in ten minutes. */
export const CHAT_PER_TEN_MIN = 30;
const SHOWN = 200;

export type ChatLine = { id: number; staff: boolean; text: string; at: string };

const cover = sql<string | null>`(select i.id from ${productImages} i where i.product_id = ${products}."id" order by i.sort_order limit 1)`;

function needShop(actor: Actor, shopId: string) {
  need(actor, "seller.access");
  if (!actor.grants.some((g) => g.role === "seller" && g.shopId === shopId)) throw new AccessDenied();
}
function clean(raw: string) {
  const text = raw.replace(/\r\n?/g, "\n").trim();
  if (!text) throw new BusinessError("Write a message first.", "empty");
  if (text.length > CHAT_MAX) throw new BusinessError("That message is too long. Send it in two parts.", "too_long");
  return text;
}

async function lines(db: Db, chatId: string): Promise<ChatLine[]> {
  const rows = await db.select().from(chatMessages).where(eq(chatMessages.chatId, chatId)).orderBy(desc(chatMessages.id)).limit(SHOWN);
  return rows.reverse().map((m) => ({ id: m.id, staff: m.fromStaff, text: m.body, at: m.createdAt.toISOString() }));
}

/** Saves the message and counts it as unread for the other side, together. */
async function post(db: Db, chatId: string, actor: Actor, staff: boolean, text: string, now: Date) {
  await db.transaction(async (tx) => {
    await tx.insert(chatMessages).values({ chatId, fromStaff: staff, userId: actor.userId, body: text, createdAt: now });
    await tx.update(chats).set({
      lastText: text.slice(0, 140), lastFromStaff: staff, lastAt: now,
      // Whoever writes has seen what came before.
      ...(staff ? { shopUnread: sql`${chats.shopUnread} + 1`, staffUnread: 0 } : { staffUnread: sql`${chats.staffUnread} + 1`, shopUnread: 0 }),
    }).where(eq(chats.id, chatId));
  });
}

// ---------------------------------------------------------------- reseller

const chatOf = async (db: Db, shopId: string, productId: string) =>
  (await db.select().from(chats).where(and(eq(chats.shopId, shopId), eq(chats.productId, productId))))[0];

export async function askGloma(db: Db, actor: Actor, shopId: string, productId: string, raw: string, ctx: Ctx): Promise<ChatLine[]> {
  needShop(actor, shopId);
  const text = clean(raw), now = ctx.now ?? new Date();
  let chat = await chatOf(db, shopId, productId);
  if (!chat) {
    // A new chat needs a product resellers can see; an old one goes on even after the product is taken off sale.
    const [p] = await db.select({ status: products.status }).from(products).where(eq(products.id, productId));
    if (p?.status !== "approved") throw new BusinessError("Product not found.", "not_found");
  }
  if (!(await rateLimit(db, `chat:user:${actor.userId}`, CHAT_PER_TEN_MIN, 600_000, now))) throw new BusinessError("You've sent many messages. Please wait a few minutes.", "rate_limited");
  if (!chat) {
    await db.insert(chats).values({ shopId, productId, createdAt: now }).onConflictDoNothing();
    chat = await chatOf(db, shopId, productId);
  }
  await post(db, chat.id, actor, false, text, now);
  return lines(db, chat.id);
}

/** The shop's conversation about a product; opening it marks the answers as read. */
export async function shopChat(db: Db, actor: Actor, shopId: string, productId: string): Promise<ChatLine[]> {
  needShop(actor, shopId);
  const chat = await chatOf(db, shopId, productId);
  if (!chat) return [];
  const out = await lines(db, chat.id);
  if (chat.shopUnread) await db.update(chats).set({ shopUnread: 0 }).where(eq(chats.id, chat.id));
  return out;
}

export async function shopChats(db: Db, actor: Actor, shopId: string) {
  needShop(actor, shopId);
  return db.select({ id: chats.id, productId: products.id, name: products.name, slug: products.slug, onSale: sql<boolean>`${products.status} = 'approved'`, cover, lastText: chats.lastText, lastFromStaff: chats.lastFromStaff, lastAt: chats.lastAt, unread: chats.shopUnread })
    .from(chats).innerJoin(products, eq(products.id, chats.productId)).where(eq(chats.shopId, shopId)).orderBy(desc(chats.lastAt)).limit(100);
}

/** How many conversations have an answer the shop hasn't read. */
export async function shopUnreadChats(db: Db, shopId: string) {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(chats).where(and(eq(chats.shopId, shopId), sql`${chats.shopUnread} > 0`));
  return r?.n ?? 0;
}

// ---------------------------------------------------------------- staff

const staffRow = { id: chats.id, shopId: shops.id, shop: shops.name, productId: products.id, product: products.name, cover, lastText: chats.lastText, lastFromStaff: chats.lastFromStaff, lastAt: chats.lastAt, unread: chats.staffUnread };

export async function staffChats(db: Db, actor: Actor) {
  need(actor, "orders.support");
  return db.select(staffRow).from(chats).innerJoin(shops, eq(shops.id, chats.shopId)).innerJoin(products, eq(products.id, chats.productId)).orderBy(desc(chats.lastAt)).limit(200);
}

export async function staffUnreadChats(db: Db) {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(chats).where(sql`${chats.staffUnread} > 0`);
  return r?.n ?? 0;
}

export async function staffChat(db: Db, actor: Actor, chatId: string) {
  need(actor, "orders.support");
  const [chat] = await db.select(staffRow).from(chats).innerJoin(shops, eq(shops.id, chats.shopId)).innerJoin(products, eq(products.id, chats.productId)).where(eq(chats.id, chatId));
  if (!chat) return null;
  const out = await lines(db, chatId);
  if (chat.unread) await db.update(chats).set({ staffUnread: 0 }).where(eq(chats.id, chatId));
  return { chat, lines: out };
}

export async function answerReseller(db: Db, actor: Actor, chatId: string, raw: string, ctx: Ctx): Promise<ChatLine[]> {
  need(actor, "orders.support");
  const text = clean(raw);
  const [chat] = await db.select({ id: chats.id }).from(chats).where(eq(chats.id, chatId));
  if (!chat) throw new BusinessError("Conversation not found.", "not_found");
  await post(db, chatId, actor, true, text, ctx.now ?? new Date());
  return lines(db, chatId);
}
