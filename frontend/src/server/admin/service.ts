/**
 * Platform administration: accounts and seller shops. Every function checks the actor's permission itself.
 */
import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import type { Db } from "../db/open";
import { auditLogs, sellerProfiles, shops, userRoles, users } from "../db/schema";
import { bankAccounts } from "../db/schema/finance";
import { audit, invalidateAllSessions, queueEmail, setUserStatus, type Ctx } from "../auth/service";
import { BusinessError, need, type Actor } from "../auth/actor";
import { activateUsers } from "./accounts";
import { appUrl } from "../env";

/** Escapes LIKE wildcards in user input. */
const like = (s: string) => s.replace(/[%_\\]/g, (c) => "\\" + c);
const isSuper = (a: Actor) => a.grants.some((g) => g.role === "super_admin");

export async function listUsers(db: Db, actor: Actor, search = "") {
  need(actor, "users.read");
  const q = search.trim();
  const rows = await db.select({
    id: users.id, email: users.email, fullName: users.fullName, status: users.status, mfa: users.mfaEnabledAt, lastLoginAt: users.lastLoginAt, createdAt: users.createdAt,
  }).from(users)
    .where(q ? or(ilike(users.email, `%${like(q)}%`), ilike(users.fullName, `%${like(q)}%`)) : undefined)
    .orderBy(desc(users.createdAt)).limit(200);
  if (!rows.length) return [];
  const grants = await db.select({ userId: userRoles.userId, role: userRoles.role })
    .from(userRoles)
    .where(inArray(userRoles.userId, rows.map((row) => row.id)));
  const rolesByUser = new Map<string, string[]>();
  for (const grant of grants) {
    const roles = rolesByUser.get(grant.userId) ?? [];
    if (!roles.includes(grant.role)) roles.push(grant.role);
    rolesByUser.set(grant.userId, roles);
  }
  return rows.map((row) => ({ ...row, roles: rolesByUser.get(row.id) ?? [] }));
}

async function guardTarget(db: Db, actor: Actor, userId: string) {
  if (userId === actor.userId) throw new BusinessError("You can't change your own account here.", "self");
  const roles = await db.select({ role: userRoles.role }).from(userRoles).where(eq(userRoles.userId, userId));
  if (roles.some((r) => r.role === "super_admin") && !isSuper(actor)) throw new BusinessError("Only a Super Admin can change another Super Admin.", "forbidden");
}

export async function changeUserStatus(db: Db, actor: Actor, userId: string, status: "active" | "suspended" | "disabled", reason: string | null, ctx: Ctx) {
  need(actor, "users.manage");
  await guardTarget(db, actor, userId);
  if (status !== "active" && !reason?.trim()) throw new BusinessError("Give a reason; it is kept in the audit log.", "reason_required", "reason");
  await setUserStatus(db, actor.userId, userId, status, reason?.trim() || null, ctx);
}

/** For a staff member who lost their authenticator: they set it up again at the next sign-in. */
export async function resetUserMfa(db: Db, actor: Actor, userId: string, ctx: Ctx) {
  need(actor, "users.manage");
  await guardTarget(db, actor, userId);
  await db.update(users).set({ mfaSecretEnc: null, mfaEnabledAt: null, updatedAt: ctx.now ?? new Date() }).where(eq(users.id, userId));
  await invalidateAllSessions(db, userId);
  await audit(db, ctx, "user.mfa_reset", { actor: actor.userId, targetType: "user", targetId: userId });
}

const SHOP_TRANSITIONS = {
  approve: { from: ["pending_approval"], to: "approved" },
  suspend: { from: ["approved", "pending_approval"], to: "suspended" },
  reinstate: { from: ["suspended"], to: "approved" },
} as const;

export async function listShops(db: Db, actor: Actor, status?: string, id?: string) {
  need(actor, "sellers.review");
  return db.select({ id: shops.id, name: shops.name, handle: shops.handle, status: shops.status, createdAt: shops.createdAt, owner: users.fullName, email: users.email, phone: users.phone, nic: sellerProfiles.nic, district: sellerProfiles.district, channels: sellerProfiles.sellChannels,
    address: sellerProfiles.address, businessName: sellerProfiles.businessName, dateOfBirth: sellerProfiles.dateOfBirth, termsAcceptedAt: sellerProfiles.termsAcceptedAt, termsVersion: sellerProfiles.termsVersion,
    bankName: bankAccounts.bankName, branchName: bankAccounts.branchName, accountName: bankAccounts.accountName, emailVerifiedAt: users.emailVerifiedAt })
    .from(shops).innerJoin(users, eq(users.id, shops.ownerUserId)).leftJoin(sellerProfiles, eq(sellerProfiles.userId, shops.ownerUserId))
    .leftJoin(bankAccounts, and(eq(bankAccounts.ownerType, "shop"), eq(bankAccounts.ownerId, shops.id)))
    .where(and(status ? eq(shops.status, status as typeof shops.$inferSelect.status) : undefined, id ? eq(shops.id, id) : undefined))
    .orderBy(sql`CASE WHEN ${shops.status} = 'pending_approval' THEN 0 ELSE 1 END`, desc(shops.createdAt)).limit(200);
}

export async function reviewShop(db: Db, actor: Actor, shopId: string, decision: keyof typeof SHOP_TRANSITIONS, reason: string | null, ctx: Ctx) {
  need(actor, "sellers.review");
  const t = SHOP_TRANSITIONS[decision];
  if (!t) throw new BusinessError("Unknown decision.");
  if (decision === "suspend" && !reason?.trim()) throw new BusinessError("Give a reason; the reseller will see it.", "reason_required", "reason");
  const [row] = await db.update(shops).set({ status: t.to, updatedAt: ctx.now ?? new Date() })
    .where(and(eq(shops.id, shopId), inArray(shops.status, [...t.from]))).returning();
  if (!row) throw new BusinessError("This shop is not in a state where that applies. Reload the page.", "state");
  if (decision === "approve") await activateUsers(db, [row.ownerUserId], ctx.now ?? new Date()); // they can sign in now
  await audit(db, ctx, `shop.${decision}`, { actor: actor.userId, targetType: "shop", targetId: shopId, metadata: { reason: reason?.trim() || null } });
  const [owner] = await db.select({ email: users.email, name: users.fullName }).from(users).where(eq(users.id, row.ownerUserId));
  const signIn = `Sign in here:\n${appUrl()}/signin\n\nUse the email address and password you signed up with. Forgot it? Choose a new one here:\n${appUrl()}/forgot-password`;
  const body = { approve: `Your shop ${row.name} is approved. You can now pick products and start selling.\n\n${signIn}`, suspend: `Your shop ${row.name} is suspended:\n${reason?.trim()}`, reinstate: `Your shop ${row.name} is active again.\n\n${signIn}` }[decision];
  if (owner) await queueEmail(db, { to: owner.email, template: `shop_${decision}`, subject: decision === "approve" ? "Your Gloma Online shop is approved" : `Gloma Online shop: ${row.name}`, body: `Hello ${owner.name},\n\n${body}\n\nQuestions? Reply to this email.\n\nGloma Online` });
  return row;
}

export async function auditPage(db: Db, actor: Actor, opts: { action?: string; before?: number; limit?: number } = {}) {
  need(actor, "audit.read");
  const limit = Math.min(opts.limit ?? 50, 200);
  const rows = await db.select({ log: auditLogs, actor: users.email }).from(auditLogs).leftJoin(users, eq(users.id, auditLogs.actorUserId))
    .where(and(opts.action ? ilike(auditLogs.action, `${like(opts.action)}%`) : undefined, opts.before ? sql`${auditLogs.id} < ${opts.before}` : undefined))
    .orderBy(desc(auditLogs.id)).limit(limit + 1);
  return { rows: rows.slice(0, limit), next: rows.length > limit ? rows[limit - 1].log.id : null };
}
