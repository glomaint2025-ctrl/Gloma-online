/**
 * Accounts made or opened by Gloma Online staff.
 * - Resellers and suppliers may sign up themselves, but can only sign in once Gloma Online approves their shop or
 *   business (see signIn). Approving also activates the account (no email confirmation needed: staff vouched for it).
 * - Staff can create a reseller or supplier account directly: it is approved at once.
 * - Staff can issue a temporary password for a reseller or supplier (to send them, e.g. on WhatsApp). It is shown
 *   once and never stored readable; the person must choose their own password at the next sign-in.
 * Passwords people choose themselves are stored only as hashes, so nobody (staff included) can ever read them.
 */
import { randomBytes, randomInt } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "../db/open";
import { organizations, sellerProfiles, sessions, shops, userRoles, users, warehouses } from "../db/schema";
import { audit, handleAvailable, invalidateAllSessions, makeHandle, TERMS_VERSION, type Ctx } from "../auth/service";
import { BusinessError, need, type Actor } from "../auth/actor";
import { hashPassword } from "../lib/crypto";
import { isRole, STAFF_ROLES, type Role } from "../auth/rbac";
import { DISTRICTS, emailSchema, handleSchema, passwordSchema, phoneSchema, staffPasswordSchema } from "../auth/validation";

/** 16 characters from letters, digits and a few symbols, with at least one of each kind; easy to read out (no 0/O, 1/l/I). */
export function temporaryPassword() {
  const sets = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnpqrstuvwxyz", "23456789", "!@#$%*-+?"];
  const all = sets.join("");
  const chars = sets.map((s) => s[randomInt(s.length)]);
  while (chars.length < 16) chars.push(all[randomBytes(1)[0] % all.length]);
  for (let i = chars.length - 1; i > 0; i--) { const j = randomInt(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
  const p = chars.join("");
  staffPasswordSchema.parse(p);
  return p;
}

/** Marks these users active and their email confirmed (staff approved them). Only accounts still waiting change. */
export async function activateUsers(db: Db | Parameters<Parameters<Db["transaction"]>[0]>[0], userIds: string[], now: Date) {
  if (!userIds.length) return;
  await db.update(users).set({ status: "active", emailVerifiedAt: sql`coalesce(${users.emailVerifiedAt}, ${now})`, updatedAt: now })
    .where(and(inArray(users.id, userIds), eq(users.status, "pending_verification")));
}

export type NewAccount =
  | { kind: "reseller"; fullName: string; email: string; phone: string; shopName: string; handle: string; district?: string | null }
  | { kind: "supplier"; fullName: string; email: string; phone: string; businessName: string; district?: string | null; address?: string | null }
  | { kind: "staff"; fullName: string; email: string; phone: string; role: Role; organizationId?: string | null };

export type UserRoleChange = {
  userId: string;
  role: Role;
  shopId?: string;
  shopName?: string;
  handle?: string;
  district?: string;
  organizationId?: string;
  businessName?: string;
  legalName?: string;
  registrationNo?: string;
  address?: string;
  acceptTerms?: boolean;
};

/** Replaces one account's grants. New reseller and supplier applications stay pending review. */
export async function changeUserRole(db: Db, actor: Actor, input: UserRoleChange, ctx: Ctx) {
  need(actor, "roles.manage");
  if (!actor.grants.some((g) => g.role === "super_admin")) throw new BusinessError("Only a Super Admin can change user roles.", "forbidden");
  if (!/^[0-9a-f-]{36}$/.test(input.userId)) throw new BusinessError("Account not found.", "not_found");
  if (!isRole(input.role)) throw new BusinessError("Choose a valid role.", "invalid", "role");
  if (input.userId === actor.userId) throw new BusinessError("You can't change your own role.", "self");

  const [target] = await db.select({ id: users.id, email: users.email, phone: users.phone })
    .from(users).where(eq(users.id, input.userId));
  if (!target) throw new BusinessError("Account not found.", "not_found");

  const now = ctx.now ?? new Date();
  const creatingShop = input.role === "seller" && !input.shopId;
  const creatingOrganization = input.role === "supplier_owner" && !input.organizationId;
  let shopName = "", handle = "", district = "";
  let businessName = "", legalName = "", registrationNo = "", address = "";

  if (creatingShop) {
    shopName = input.shopName?.trim() ?? "";
    if (shopName.length < 3 || shopName.length > 60) throw new BusinessError("Shop names need 3–60 characters.", "invalid", "shopName");
    // Left empty, the link is made from the shop name like a reseller's own sign-up.
    const parsedHandle = input.handle?.trim() ? handleSchema.safeParse(input.handle) : { success: true as const, data: await makeHandle(db, shopName) };
    if (!parsedHandle.success) throw new BusinessError(parsedHandle.error.issues[0]?.message ?? "Choose a valid shop link.", "invalid", "handle");
    handle = parsedHandle.data;
    district = input.district?.trim() ?? "";
    if (!(DISTRICTS as readonly string[]).includes(district)) throw new BusinessError("Choose a district.", "invalid", "district");
    if (!input.acceptTerms) throw new BusinessError("Confirm that the user has accepted the reseller terms.", "terms", "acceptTerms");
    if (!(await handleAvailable(db, handle))) throw new BusinessError("That shop link is taken. Try another.", "handle_taken", "handle");
  }

  if (creatingOrganization) {
    businessName = input.businessName?.trim() ?? "";
    legalName = input.legalName?.trim() ?? "";
    registrationNo = input.registrationNo?.trim() ?? "";
    district = input.district?.trim() ?? "";
    address = input.address?.trim() ?? "";
    if (businessName.length < 2 || businessName.length > 120) throw new BusinessError("Enter a business name (2–120 characters).", "invalid", "businessName");
    if (legalName.length > 160) throw new BusinessError("Registered name must be 160 characters or fewer.", "invalid", "legalName");
    if (registrationNo.length > 60) throw new BusinessError("Registration number must be 60 characters or fewer.", "invalid", "registrationNo");
    if (!(DISTRICTS as readonly string[]).includes(district)) throw new BusinessError("Choose a district.", "invalid", "district");
    if (address.length < 5 || address.length > 300) throw new BusinessError("Enter a business address (5–300 characters).", "invalid", "address");
    if (!input.acceptTerms) throw new BusinessError("Confirm that the user has accepted the supplier terms.", "terms", "acceptTerms");
  }

  let shopId: string | null = null;
  let organizationId: string | null = null;
  let pendingApproval = false;
  let oldRoles: string[] = [];

  try {
    await db.transaction(async (tx) => {
      const oldGrants = await tx.select({ role: userRoles.role, organizationId: userRoles.organizationId })
        .from(userRoles).where(eq(userRoles.userId, target.id));
      oldRoles = [...new Set(oldGrants.map((g) => g.role))];

      if (input.role === "seller") {
        if (input.shopId) {
          if (!/^[0-9a-f-]{36}$/.test(input.shopId)) throw new BusinessError("Choose a valid shop.", "invalid", "shopId");
          const [shop] = await tx.select({ id: shops.id, status: shops.status }).from(shops)
            .where(and(eq(shops.id, input.shopId), eq(shops.ownerUserId, target.id)));
          if (!shop) throw new BusinessError("That shop does not belong to this user.", "invalid", "shopId");
          shopId = shop.id;
          pendingApproval = shop.status === "pending_approval";
        } else {
          const [shop] = await tx.insert(shops).values({
            ownerUserId: target.id, name: shopName, handle, status: "pending_approval",
          }).returning({ id: shops.id });
          shopId = shop.id;
          pendingApproval = true;
          const [profile] = await tx.select({ userId: sellerProfiles.userId }).from(sellerProfiles).where(eq(sellerProfiles.userId, target.id));
          if (profile) {
            await tx.update(sellerProfiles).set({ district, termsAcceptedAt: now, termsVersion: TERMS_VERSION, updatedAt: now })
              .where(eq(sellerProfiles.userId, target.id));
          } else {
            await tx.insert(sellerProfiles).values({
              userId: target.id, district, termsAcceptedAt: now, termsVersion: TERMS_VERSION,
            });
          }
        }
      } else if (input.role === "supplier_owner") {
        if (input.organizationId) {
          if (!/^[0-9a-f-]{36}$/.test(input.organizationId)) throw new BusinessError("Choose a valid organisation.", "invalid", "organizationId");
          const [org] = await tx.select({ id: organizations.id, status: organizations.status, contactEmail: organizations.contactEmail })
            .from(organizations).where(eq(organizations.id, input.organizationId));
          const owned = oldGrants.some((g) => g.organizationId === input.organizationId);
          if (!org || (!owned && org.contactEmail !== target.email)) throw new BusinessError("That organisation is not linked to this user.", "invalid", "organizationId");
          organizationId = org.id;
          pendingApproval = org.status === "pending_verification" || org.status === "under_review";
        } else {
          const [org] = await tx.insert(organizations).values({
            name: businessName, legalName: legalName || null, registrationNo: registrationNo || null,
            contactEmail: target.email, contactPhone: target.phone, district, address, status: "pending_verification",
          }).returning({ id: organizations.id });
          organizationId = org.id;
          pendingApproval = true;
          await tx.insert(warehouses).values({
            organizationId: org.id, code: "MAIN", name: "Main store", district, address,
          });
        }
      } else if (input.role === "supplier_staff" || input.role === "warehouse_operator") {
        if (!input.organizationId || !/^[0-9a-f-]{36}$/.test(input.organizationId)) {
          throw new BusinessError("Choose an approved supplier organisation.", "invalid", "organizationId");
        }
        const [org] = await tx.select({ id: organizations.id }).from(organizations)
          .where(and(eq(organizations.id, input.organizationId), eq(organizations.status, "approved")));
        if (!org) throw new BusinessError("Choose an approved supplier organisation.", "invalid", "organizationId");
        organizationId = org.id;
      }

      await tx.delete(userRoles).where(eq(userRoles.userId, target.id));
      await tx.insert(userRoles).values({
        userId: target.id, role: input.role, organizationId, shopId, grantedBy: actor.userId,
      });
      // A new staff member may have a short password from before: they choose a staff one at their next sign-in.
      if (STAFF_ROLES.includes(input.role) && !oldRoles.some((r) => STAFF_ROLES.includes(r as Role))) {
        await tx.update(users).set({ mustChangePassword: true, updatedAt: ctx.now ?? new Date() }).where(eq(users.id, target.id));
      }
      await tx.delete(sessions).where(eq(sessions.userId, target.id));
    });
  } catch (e) {
    const message = String((e as { cause?: { message?: string } }).cause?.message ?? (e as Error).message);
    if (message.includes("shops_handle_uq")) throw new BusinessError("That shop link was just taken. Choose another.", "handle_taken", "handle");
    throw e;
  }

  await audit(db, ctx, "user.role_changed", {
    actor: actor.userId, targetType: "user", targetId: target.id,
    metadata: {
      previousRoles: oldRoles,
      role: input.role,
      shopId,
      organizationId,
      pendingApproval,
      termsConfirmedByAdmin: creatingShop || creatingOrganization,
    },
  });
  return { pendingApproval };
}

/** Creates an approved reseller (with their shop) or supplier (with their business and a main warehouse). Returns the temporary password, to show once. */
export async function createAccount(db: Db, actor: Actor, input: NewAccount, ctx: Ctx) {
  need(actor, "users.manage");
  need(actor, input.kind === "reseller" ? "sellers.review" : input.kind === "supplier" ? "suppliers.review" : "users.manage");
  const now = ctx.now ?? new Date();
  const fullName = input.fullName.trim();
  if (fullName.length < 2) throw new BusinessError("Enter their name.", "invalid", "fullName");
  const email = emailSchema.safeParse(input.email);
  if (!email.success) throw new BusinessError("Enter a valid email address.", "invalid", "email");
  const phone = phoneSchema.safeParse(input.phone);
  if (!phone.success) throw new BusinessError("Enter a Sri Lankan mobile number, e.g. 07X XXX XXXX.", "invalid", "phone");
  const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.email, email.data));
  if (exists) throw new BusinessError("There is already an account with this email. Find it in Users and issue a temporary password instead.", "email_taken", "email");
  let handle = "";
  if (input.kind === "staff") {
    if (!isRole(input.role) || !STAFF_ROLES.includes(input.role) && input.role !== "warehouse_operator" && input.role !== "courier_operator") {
      throw new BusinessError("Choose a valid staff role.", "invalid", "role");
    }
    if (input.role === "super_admin" && !actor.grants.some((g) => g.role === "super_admin")) {
      throw new BusinessError("Only a Super Admin can create another Super Admin.", "forbidden", "role");
    }
    if (input.role === "warehouse_operator") {
      if (!input.organizationId) throw new BusinessError("Choose a supplier organisation.", "invalid", "organizationId");
      const [org] = await db.select({ id: organizations.id }).from(organizations).where(eq(organizations.id, input.organizationId));
      if (!org) throw new BusinessError("Organisation not found.", "invalid", "organizationId");
    }
  } else if (input.kind === "reseller") {
    if (input.shopName.trim().length < 3) throw new BusinessError("Shop names need at least 3 characters.", "invalid", "shopName");
    const h = input.handle?.trim() ? handleSchema.safeParse(input.handle) : { success: true as const, data: await makeHandle(db, input.shopName) };
    if (!h.success) throw new BusinessError("Shop link: 3–40 letters, numbers or hyphens.", "invalid", "handle");
    if (!(await handleAvailable(db, h.data))) throw new BusinessError("That shop link is taken. Try another.", "handle_taken", "handle");
    handle = h.data;
  } else if (input.businessName.trim().length < 2) throw new BusinessError("Enter the business name.", "invalid", "businessName");

  const password = temporaryPassword();
  const passwordHash = await hashPassword(password);
  const out = await db.transaction(async (tx) => {
    const [u] = await tx.insert(users).values({
      email: email.data, passwordHash, fullName, phone: phone.data, status: "active", emailVerifiedAt: now, mustChangePassword: true,
    }).returning({ id: users.id });
    if (input.kind === "staff") {
      await tx.insert(userRoles).values({
        userId: u.id,
        role: input.role,
        organizationId: input.role === "warehouse_operator" ? input.organizationId ?? null : null,
        grantedBy: actor.userId,
      });
      return { userId: u.id, targetType: "user", targetId: u.id };
    }
    if (input.kind === "reseller") {
      const [s] = await tx.insert(shops).values({ ownerUserId: u.id, name: input.shopName.trim(), handle, status: "approved" }).returning({ id: shops.id });
      await tx.insert(userRoles).values({ userId: u.id, role: "seller", shopId: s.id });
      return { userId: u.id, targetType: "shop", targetId: s.id };
    }
    const [o] = await tx.insert(organizations).values({
      name: input.businessName.trim(), contactEmail: email.data, contactPhone: phone.data, district: input.district ?? null, address: input.address?.trim() || null,
      status: "approved", reviewedBy: actor.userId, reviewedAt: now,
    }).returning({ id: organizations.id });
    await tx.insert(userRoles).values({ userId: u.id, role: "supplier_owner", organizationId: o.id });
    await tx.insert(warehouses).values({ organizationId: o.id, code: "MAIN", name: "Main store", district: input.district ?? null });
    return { userId: u.id, targetType: "organization", targetId: o.id };
  });
  await audit(db, ctx, "admin.account_created", { actor: actor.userId, targetType: "user", targetId: out.userId, metadata: { kind: input.kind, [out.targetType]: out.targetId } });
  return { userId: out.userId, email: email.data, password };
}

/** A new temporary password for a reseller or supplier, shown once. Their sessions end; they choose their own at next sign-in. */
export async function issueTemporaryPassword(db: Db, actor: Actor, userId: string, ctx: Ctx) {
  need(actor, "users.manage");
  if (!/^[0-9a-f-]{36}$/.test(userId)) throw new BusinessError("Account not found.", "not_found");
  if (userId === actor.userId) throw new BusinessError("Change your own password from your account, not here.", "self");
  const [u] = await db.select({ id: users.id, email: users.email }).from(users).where(eq(users.id, userId));
  if (!u) throw new BusinessError("Account not found.", "not_found");
  const roles = await db.select({ role: userRoles.role }).from(userRoles).where(eq(userRoles.userId, userId));
  if (roles.some((r) => STAFF_ROLES.includes(r.role as Role))) throw new BusinessError("Staff accounts reset their own password with “Forgot password”.", "staff");
  const password = temporaryPassword();
  const now = ctx.now ?? new Date();
  await db.update(users).set({ passwordHash: await hashPassword(password), mustChangePassword: true, updatedAt: now }).where(eq(users.id, u.id));
  await invalidateAllSessions(db, u.id);
  await audit(db, ctx, "admin.temporary_password", { actor: actor.userId, targetType: "user", targetId: u.id });
  return { email: u.email, password };
}

/** The signed-in person chooses their own password (after a temporary one, or any time). Other sessions end. */
export async function changeOwnPassword(db: Db, userId: string, sessionId: string, newPassword: string, ctx: Ctx) {
  const roles = await db.select({ role: userRoles.role }).from(userRoles).where(eq(userRoles.userId, userId));
  const p = (roles.some((r) => STAFF_ROLES.includes(r.role as Role)) ? staffPasswordSchema : passwordSchema).safeParse(newPassword);
  if (!p.success) throw new BusinessError(p.error.issues[0]?.message ?? "Choose a stronger password.", "weak", "password");
  const now = ctx.now ?? new Date();
  await db.update(users).set({ passwordHash: await hashPassword(p.data), mustChangePassword: false, updatedAt: now }).where(eq(users.id, userId));
  await db.delete(sessions).where(and(eq(sessions.userId, userId), sql`${sessions.id} <> ${sessionId}`));
  await audit(db, ctx, "user.password_changed", { actor: userId, targetType: "user", targetId: userId });
}
