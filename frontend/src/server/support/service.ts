import "server-only";
import { randomBytes } from "node:crypto";
import { desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import { helpMessages, orders, users } from "../db/schema";
import { audit, queueEmail, rateLimit, type Ctx } from "../auth/service";
import { BusinessError, need, type Actor } from "../auth/actor";
import { supportEmail } from "../env";
import type { CustomerHelpRequest, HelpRequest } from "./topics";

export type HelpSender = { userId: string; name: string; email: string; area: "Reseller" | "Supplier"; place: string | null };

/** At most this many help messages per person per hour, so the inbox can't be flooded. */
export const HELP_PER_HOUR = 5;
/** Many phones share one mobile-network address in Sri Lanka, so the limit per address is higher than per person. */
export const HELP_PER_ADDRESS = 30;
const tooMany = () => new BusinessError("You've sent several messages this hour. We'll reply to those first. Please try again later.", "rate_limited");
const newRef = () => `HLP-${randomBytes(3).toString("hex").toUpperCase()}`;

type Saved = { area: "Customer" | "Reseller" | "Supplier"; userId: string | null; name: string; email: string | null; phone: string | null; place: string | null; topic: string; subject: string; message: string; orderRef: string | null };

/** Keeps the message for Admin > Help messages, then emails the support inbox. The message is safe even if the email fails. */
async function saveAndEmail(db: Db, m: Saved, ctx: Ctx) {
  let ref = newRef();
  while (!(await db.insert(helpMessages).values({ ...m, ref, createdAt: ctx.now ?? new Date() }).onConflictDoNothing({ target: helpMessages.ref }).returning({ id: helpMessages.id })).length) ref = newRef();
  await audit(db, ctx, "support.message_sent", { actor: m.userId, targetType: "help_message", targetId: ref, metadata: { ref, topic: m.topic, area: m.area } });
  const to = supportEmail();
  if (to) {
    const lines = [
      `From: ${m.name}${m.email ? ` <${m.email}>` : ""}`,
      `${m.area}${m.place ? `: ${m.place}` : ""}`,
      m.phone && `Phone: ${m.phone}`,
      m.orderRef && `Order: ${m.orderRef}`,
      `Topic: ${m.topic}`,
      `Reference: ${ref}`,
      "",
      m.message,
      "",
      m.email ? "Reply to this email to answer them directly." : `They gave no email address. Call or message ${m.phone}.`,
    ].filter((l): l is string => typeof l === "string");
    await queueEmail(db, { to, replyTo: m.email ?? undefined, template: "help_request", subject: `[${m.area}] ${m.subject} (${ref})`, body: lines.join("\n") });
  }
  return { ref, to };
}

/**
 * A reseller's or supplier's question: kept for staff, emailed to the support inbox (replies go straight back to them),
 * and copied to the sender with a reference number. Returns the reference.
 */
export async function sendHelpRequest(db: Db, from: HelpSender, r: HelpRequest, ctx: Ctx) {
  if (!(await rateLimit(db, `help:user:${from.userId}`, HELP_PER_HOUR, 3600_000, ctx.now ?? new Date()))) throw tooMany();
  const { ref, to } = await saveAndEmail(db, { area: from.area, userId: from.userId, name: from.name, email: from.email, phone: r.phone || null, place: from.place, topic: r.topic, subject: r.subject, message: r.message, orderRef: r.orderRef || null }, ctx);
  await queueEmail(db, {
    to: from.email, replyTo: to ?? undefined, template: "help_receipt", subject: `We got your message (${ref})`,
    body: `Hi ${from.name.split(" ")[0]},\n\nThanks for writing to Gloma Online. Our team will reply to this email address, usually within one working day.\n\nYour reference: ${ref}\nTopic: ${r.topic}\nTitle: ${r.subject}\n\nYour message:\n${r.message}\n\nTo add something, reply to this email and keep the reference in the subject.\n\nGloma Online`,
  });
  return ref;
}

/**
 * A question from someone who buys (no account needed). No copy is emailed to the address they typed: nobody has shown it
 * is theirs, and the form must not send mail to strangers. They see the reference on the page instead.
 */
export async function sendCustomerHelp(db: Db, r: CustomerHelpRequest, ctx: Ctx) {
  const now = ctx.now ?? new Date();
  if (ctx.ip && !(await rateLimit(db, `help:ip:${ctx.ip}`, HELP_PER_ADDRESS, 3600_000, now))) throw tooMany();
  if (!(await rateLimit(db, `help:phone:${r.phone.slice(-9)}`, HELP_PER_HOUR, 3600_000, now))) throw tooMany();
  return (await saveAndEmail(db, { area: "Customer", userId: null, name: r.name, email: r.email || null, phone: r.phone, place: null, topic: r.topic, subject: r.topic, message: r.message, orderRef: r.orderRef || null }, ctx)).ref;
}

// ---------------------------------------------------------------- staff

/** Help messages for staff, newest first, with the order they mention when it exists. */
export async function listHelp(db: Db, actor: Actor, show: "new" | "done" | "all" = "new") {
  need(actor, "orders.support");
  return db.select({ m: helpMessages, orderId: orders.id, doneByName: users.fullName }).from(helpMessages)
    .leftJoin(orders, eq(orders.reference, sql`upper(${helpMessages.orderRef})`)).leftJoin(users, eq(users.id, helpMessages.doneBy))
    .where(show === "new" ? isNull(helpMessages.doneAt) : show === "done" ? isNotNull(helpMessages.doneAt) : undefined)
    .orderBy(desc(helpMessages.createdAt)).limit(200);
}

export async function newHelpCount(db: Db) {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(helpMessages).where(isNull(helpMessages.doneAt));
  return r?.n ?? 0;
}

export async function setHelpDone(db: Db, actor: Actor, id: string, done: boolean, ctx: Ctx) {
  need(actor, "orders.support");
  const [m] = await db.update(helpMessages).set(done ? { doneAt: ctx.now ?? new Date(), doneBy: actor.userId } : { doneAt: null, doneBy: null }).where(eq(helpMessages.id, id)).returning({ ref: helpMessages.ref });
  if (!m) throw new BusinessError("Message not found.", "not_found");
  await audit(db, ctx, done ? "support.message_done" : "support.message_reopened", { actor: actor.userId, targetType: "help_message", targetId: m.ref });
}
