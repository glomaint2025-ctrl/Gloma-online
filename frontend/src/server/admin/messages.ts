import "server-only";
import { and, desc, eq, inArray } from "drizzle-orm";
import type { Db } from "../db/client";
import { organizations, shops, userRoles, users } from "../db/schema";
import { audit, queueEmail, rateLimit, type Ctx } from "../auth/service";
import { BusinessError, need, type Actor } from "../auth/actor";
import { STAFF_ROLES, type Role } from "../auth/rbac";
import { appUrl, supportEmail } from "../env";
import { MESSAGE_BATCH, MESSAGE_MAX, messageBody, SUBJECT_MAX, type Person } from "@/lib/people-message";

/** Gmail stops an account that sends about 500 emails a day, so this stays below it and leaves room for sign-up and order emails. */
export const PEOPLE_EMAILS_PER_DAY = 300;

/** Suppliers and resellers who signed up, newest first. Staff, suspended and closed accounts are left out. */
export async function listPeople(db: Db, actor: Actor): Promise<Person[]> {
  need(actor, "users.manage");
  const rows = await db.select({
    id: users.id, name: users.fullName, email: users.email, phone: users.phone, status: users.status, lastLoginAt: users.lastLoginAt,
    role: userRoles.role, shop: shops.name, shopStatus: shops.status, org: organizations.name, orgStatus: organizations.status,
  }).from(users).innerJoin(userRoles, eq(userRoles.userId, users.id))
    .leftJoin(shops, eq(shops.id, userRoles.shopId)).leftJoin(organizations, eq(organizations.id, userRoles.organizationId))
    .where(inArray(users.status, ["active", "pending_verification"])).orderBy(desc(users.createdAt), users.id);
  const staff = new Set(rows.filter((r) => STAFF_ROLES.includes(r.role as Role)).map((r) => r.id));
  const out = new Map<string, Person>();
  for (const r of rows) {
    const kind = r.role === "seller" ? "Reseller" : r.role === "supplier_owner" || r.role === "supplier_staff" ? "Supplier" : null;
    const state = kind === "Reseller" ? r.shopStatus : r.orgStatus;
    if (!kind || staff.has(r.id) || state === "suspended" || state === "rejected" || state === "closed") continue;
    const p = out.get(r.id) ?? { id: r.id, name: r.name, email: r.email, phone: r.phone, kinds: [], place: null, approved: false, signedIn: !!r.lastLoginAt };
    if (!p.kinds.includes(kind)) p.kinds.push(kind);
    p.place ??= kind === "Reseller" ? r.shop : r.org;
    if (r.status === "active" && state === "approved") p.approved = true;
    out.set(r.id, p);
  }
  return [...out.values()];
}

/** Emails one batch of people, each on their own (nobody sees anyone else's address). Says who it reached, so only the rest are tried again. */
export async function emailPeople(db: Db, actor: Actor, input: { ids: string[]; subject: string; message: string; link: boolean }, ctx: Ctx) {
  need(actor, "users.manage");
  const subject = input.subject.replace(/\s+/g, " ").trim(), message = input.message.trim();
  if (!subject || subject.length > SUBJECT_MAX) throw new BusinessError("Write a short title.", "invalid", "subject");
  if (!message || message.length > MESSAGE_MAX) throw new BusinessError("Write your message.", "invalid", "message");
  const ids = new Set(input.ids);
  if (!ids.size || ids.size > MESSAGE_BATCH) throw new BusinessError("Choose who to send it to.", "invalid", "ids");
  const people = (await listPeople(db, actor)).filter((p) => ids.has(p.id));
  const now = ctx.now ?? new Date();
  const sent: string[] = [], failed: string[] = [];
  let full = false;
  for (const p of people) {
    if (!(await rateLimit(db, "people-email", PEOPLE_EMAILS_PER_DAY, 24 * 3600_000, now))) { full = true; break; }
    const ok = await queueEmail(db, { to: p.email, replyTo: supportEmail() ?? undefined, template: "staff_message", subject, body: messageBody(p, message, input.link, appUrl()) });
    (ok ? sent : failed).push(p.id);
  }
  if (sent.length) await audit(db, ctx, "admin.people_emailed", { actor: actor.userId, metadata: { subject, link: input.link, people: sent } });
  return { sent, failed, full };
}
