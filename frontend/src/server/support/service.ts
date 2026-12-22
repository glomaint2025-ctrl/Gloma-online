import "server-only";
import { randomBytes } from "node:crypto";
import type { Db } from "../db/client";
import { audit, queueEmail, rateLimit, type Ctx } from "../auth/service";
import { BusinessError } from "../auth/actor";
import { supportEmail } from "../env";
import type { HelpRequest } from "./topics";

export type HelpSender = { userId: string; name: string; email: string; area: "Reseller" | "Supplier"; place: string | null };

/** At most this many help messages per person per hour, so the inbox can't be flooded. */
export const HELP_PER_HOUR = 5;

/**
 * Sends a reseller's or supplier's question to Gloma Online's support inbox (replies go straight back to them)
 * and a copy with a reference number to the sender. Returns the reference.
 */
export async function sendHelpRequest(db: Db, from: HelpSender, r: HelpRequest, ctx: Ctx) {
  if (!(await rateLimit(db, `help:user:${from.userId}`, HELP_PER_HOUR, 3600_000, ctx.now ?? new Date())))
    throw new BusinessError("You've sent several messages this hour. We'll reply to those first. Please try again later.", "rate_limited");
  const to = supportEmail();
  if (!to) throw new BusinessError("Messages can't be sent right now. Please try again later.", "no_inbox");
  const ref = `HLP-${randomBytes(3).toString("hex").toUpperCase()}`;
  const lines = [
    `From: ${from.name} <${from.email}>`,
    `${from.area}${from.place ? `: ${from.place}` : ""}`,
    r.phone && `Phone: ${r.phone}`,
    r.orderRef && `Order: ${r.orderRef}`,
    `Topic: ${r.topic}`,
    `Reference: ${ref}`,
    "",
    r.message,
    "",
    "Reply to this email to answer them directly.",
  ].filter((l): l is string => typeof l === "string");
  await queueEmail(db, { to, replyTo: from.email, template: "help_request", subject: `[${from.area}] ${r.subject} (${ref})`, body: lines.join("\n") });
  await queueEmail(db, {
    to: from.email, replyTo: to, template: "help_receipt", subject: `We got your message (${ref})`,
    body: `Hi ${from.name.split(" ")[0]},\n\nThanks for writing to Gloma Online. Our team will reply to this email address, usually within one working day.\n\nYour reference: ${ref}\nTopic: ${r.topic}\nTitle: ${r.subject}\n\nYour message:\n${r.message}\n\nTo add something, reply to this email and keep the reference in the subject.\n\nGloma Online`,
  });
  await audit(db, ctx, "support.message_sent", { actor: from.userId, targetType: "user", targetId: from.userId, metadata: { ref, topic: r.topic, area: from.area } });
  return ref;
}
