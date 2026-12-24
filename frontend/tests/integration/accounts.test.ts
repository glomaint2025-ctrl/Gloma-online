import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { testDb } from "../support/db";
import type { Db } from "@/server/db/open";
import { auditLogs, emailOutbox, organizations, sellerProfiles, sessions, shops, userRoles, users, warehouses } from "@/server/db/schema";
import { grantsOf, registerSeller, signIn, type Ctx, issueToken, resetPassword } from "@/server/auth/service";
import type { Role } from "@/server/auth/rbac";
import type { Actor } from "@/server/auth/actor";
import * as accounts from "@/server/admin/accounts";
import * as admin from "@/server/admin/service";
import * as supplier from "@/server/supplier/service";
import { hashPassword } from "@/server/lib/crypto";

let db: Db, close: () => Promise<void>;
const ctx: Ctx = { ip: "10.8.0.1", userAgent: "vitest" };
const APP = "http://localhost:3100";
let adminA: Actor, supportA: Actor, superAdminA: Actor;

async function staff(email: string, role: Role): Promise<Actor> {
  const [u] = await db.insert(users).values({ email, fullName: role, status: "active" }).returning();
  await db.insert(userRoles).values({ userId: u.id, role });
  return { userId: u.id, grants: await grantsOf(db, u.id) };
}

beforeAll(async () => {
  ({ db, close } = await testDb());
  adminA = await staff("admin@acc.test", "platform_admin");
  supportA = await staff("support@acc.test", "support_officer");
  superAdminA = await staff("super@acc.test", "super_admin");
});
afterAll(async () => close());

const mail = async (to: string, template: string) =>
  (await db.select().from(emailOutbox).where(and(eq(emailOutbox.toAddress, to), eq(emailOutbox.template, template))))[0]?.bodyText;

describe("sign-up waits for Smarttime's approval", () => {
  it("a reseller who signed up can sign in only after their shop is approved (approval also confirms the account)", async () => {
    const r = await registerSeller(db, { fullName: "Self Signup", email: "self@acc.test", phone: "0771234567", password: "self pass 123", shopName: "Self Shop", handle: "self-shop", district: "Colombo", acceptTerms: true }, ctx, { autoApprove: false, appUrl: APP });
    if (!r.ok) throw new Error(r.error);
    expect((await signIn(db, "self@acc.test", "self pass 123", { ...ctx, ip: "10.8.0.2" }))).toMatchObject({ ok: false, code: "pending_approval" });
    await admin.reviewShop(db, adminA, r.value.shopId, "approve", null, ctx);
    expect((await signIn(db, "self@acc.test", "self pass 123", { ...ctx, ip: "10.8.0.3" })).ok).toBe(true);
    expect(await mail("self@acc.test", "shop_approve")).toMatch(/^Hello Self Signup,[^]*https?:\/\/\S+\/signin\n/);
  });

  it("a supplier can be approved before sending documents, and can then sign in", async () => {
    const r = await supplier.registerSupplier(db, { fullName: "Supp", email: "supp@acc.test", phone: "0771234567", password: "supp pass 123", businessName: "Supp Co", district: "Colombo", address: "1 Main St", acceptTerms: true }, ctx, { appUrl: APP });
    expect(await signIn(db, "supp@acc.test", "supp pass 123", { ...ctx, ip: "10.8.0.4" })).toMatchObject({ ok: false, code: "pending_approval" });
    await supplier.reviewSupplier(db, adminA, r.organizationId, "approve", null, ctx);
    expect((await signIn(db, "supp@acc.test", "supp pass 123", { ...ctx, ip: "10.8.0.5" })).ok).toBe(true);
    expect(await mail("supp@acc.test", "supplier_approve")).toMatch(/^Hello Supp,[^]*https?:\/\/\S+\/signin\n/);
  });
});

describe("accounts made by Smarttime", () => {
  it("lists role grants for staff, resellers and suppliers", async () => {
    const rows = await admin.listUsers(db, adminA);
    expect(rows.find((row) => row.email === "support@acc.test")?.roles).toContain("support_officer");
  });

  it("creates approved staff accounts with the selected role and a temporary password", async () => {
    const r = await accounts.createAccount(db, adminA, {
      kind: "staff",
      fullName: "Finance User",
      email: "finance@acc.test",
      phone: "0771234567",
      role: "finance_officer",
    }, ctx);
    expect(r.password).toHaveLength(16);
    const [u] = await db.select().from(users).where(eq(users.id, r.userId));
    expect(u).toMatchObject({ status: "active", mustChangePassword: true });
    expect((await grantsOf(db, r.userId))[0].role).toBe("finance_officer");
    expect((await signIn(db, r.email, r.password, { ...ctx, ip: "10.8.0.20" })).ok).toBe(true);
  });

  it("creates an approved reseller with a temporary password they must change", async () => {
    await expect(accounts.createAccount(db, supportA, { kind: "reseller", fullName: "New One", email: "new@acc.test", phone: "0771234567", shopName: "New Shop", handle: "new-shop" }, ctx)).rejects.toBeInstanceOf(Error);
    const r = await accounts.createAccount(db, adminA, { kind: "reseller", fullName: "New One", email: "New@Acc.test", phone: "077 123 4567", shopName: "New Shop", handle: "new-shop" }, ctx);
    expect(r.email).toBe("new@acc.test");
    expect(r.password).toHaveLength(16);
    const [u] = await db.select().from(users).where(eq(users.id, r.userId));
    expect(u).toMatchObject({ status: "active", mustChangePassword: true });
    expect(u.passwordHash).not.toContain(r.password);
    const [s] = await db.select().from(shops).where(eq(shops.ownerUserId, r.userId));
    expect(s).toMatchObject({ status: "approved", handle: "new-shop" });
    const login = await signIn(db, "new@acc.test", r.password, { ...ctx, ip: "10.8.1.1" });
    expect(login.ok).toBe(true);
    await expect(accounts.createAccount(db, adminA, { kind: "reseller", fullName: "Dup", email: "new@acc.test", phone: "0771234567", shopName: "Dup Shop", handle: "dup-shop" }, ctx)).rejects.toThrow(/already an account/);
    await expect(accounts.createAccount(db, adminA, { kind: "reseller", fullName: "Dup", email: "dup@acc.test", phone: "0771234567", shopName: "Dup Shop", handle: "new-shop" }, ctx)).rejects.toThrow(/taken/);
  });

  it("creates an approved supplier with a main warehouse", async () => {
    const r = await accounts.createAccount(db, adminA, { kind: "supplier", fullName: "Sup Owner", email: "sup2@acc.test", phone: "0771234567", businessName: "Sup Two" }, ctx);
    const g = await grantsOf(db, r.userId);
    expect(g[0].role).toBe("supplier_owner");
    const [o] = await db.select().from(organizations).where(eq(organizations.id, g[0].organizationId!));
    expect(o.status).toBe("approved");
    expect((await signIn(db, "sup2@acc.test", r.password, { ...ctx, ip: "10.8.1.2" })).ok).toBe(true);
  });

  it("a temporary password replaces the old one, ends sessions, and is never stored readable; staff accounts are refused", async () => {
    const r = await accounts.createAccount(db, adminA, { kind: "reseller", fullName: "Temp", email: "temp@acc.test", phone: "0771234567", shopName: "Temp Shop", handle: "temp-shop" }, ctx);
    const login = await signIn(db, "temp@acc.test", r.password, { ...ctx, ip: "10.8.2.1" });
    if (!login.ok) throw new Error(login.error);
    await accounts.changeOwnPassword(db, r.userId, "x", "my own pass 99", ctx);
    expect((await db.select().from(users).where(eq(users.id, r.userId)))[0].mustChangePassword).toBe(false);
    await expect(accounts.issueTemporaryPassword(db, supportA, r.userId, ctx)).rejects.toBeInstanceOf(Error); // needs users.manage
    const t = await accounts.issueTemporaryPassword(db, adminA, r.userId, ctx);
    expect((await db.select().from(sessions).where(eq(sessions.userId, r.userId)))).toHaveLength(0);
    expect((await signIn(db, "temp@acc.test", "my own pass 99", { ...ctx, ip: "10.8.2.2" })).ok).toBe(false);
    expect((await signIn(db, "temp@acc.test", t.password, { ...ctx, ip: "10.8.2.3" })).ok).toBe(true);
    expect((await db.select().from(users).where(eq(users.id, r.userId)))[0].mustChangePassword).toBe(true);
    await expect(accounts.issueTemporaryPassword(db, adminA, supportA.userId, ctx)).rejects.toThrow(/Staff accounts/);
    await expect(accounts.issueTemporaryPassword(db, adminA, adminA.userId, ctx)).rejects.toThrow(/own password/);
    const logs = await db.select().from(auditLogs).where(eq(auditLogs.action, "admin.temporary_password"));
    expect(JSON.stringify(logs)).not.toContain(t.password);
    await accounts.changeOwnPassword(db, r.userId, "x", "1234", ctx); // resellers choose any password
    expect((await signIn(db, "temp@acc.test", "1234", { ...ctx, ip: "10.8.2.4" })).ok).toBe(true);
    await expect(accounts.changeOwnPassword(db, r.userId, "x", "", ctx)).rejects.toThrow(/Enter a password/);
    await expect(accounts.changeOwnPassword(db, adminA.userId, "x", "1234", ctx)).rejects.toThrow(/10 characters/); // staff do not
    const link = await issueToken(db, adminA.userId, "password_reset", 3600_000, new Date());
    expect(await resetPassword(db, link, "1234", ctx)).toMatchObject({ ok: false, field: "password" }); // and the link still works afterwards
    expect((await resetPassword(db, link, "staff pass 123", ctx)).ok).toBe(true);
  });
});

describe("Super Admin role editing", () => {
  it("only lets a Super Admin change roles and moves a customer into a pending reseller application", async () => {
    const [user] = await db.insert(users).values({
      email: "promote-reseller@acc.test",
      fullName: "Promote Reseller",
      passwordHash: await hashPassword("reseller pass 123"),
      status: "active",
      emailVerifiedAt: new Date(),
    }).returning();
    await db.insert(userRoles).values({ userId: user.id, role: "customer" });
    const before = await signIn(db, user.email, "reseller pass 123", { ...ctx, ip: "10.8.10.1" });
    expect(before.ok).toBe(true);

    await expect(accounts.changeUserRole(db, adminA, { userId: user.id, role: "customer" }, ctx))
      .rejects.toThrow(/access/);
    const result = await accounts.changeUserRole(db, superAdminA, {
      userId: user.id,
      role: "seller",
      shopName: "Pending Reseller Shop",
      handle: "pending-reseller-shop",
      district: "Kandy",
      acceptTerms: true,
    }, ctx);

    expect(result.pendingApproval).toBe(true);
    const roles = await db.select().from(userRoles).where(eq(userRoles.userId, user.id));
    expect(roles).toHaveLength(1);
    expect(roles[0]).toMatchObject({ role: "seller", organizationId: null });
    const [shop] = await db.select().from(shops).where(eq(shops.ownerUserId, user.id));
    expect(shop).toMatchObject({ status: "pending_approval", handle: "pending-reseller-shop" });
    expect((await db.select().from(sellerProfiles).where(eq(sellerProfiles.userId, user.id)))).toHaveLength(1);
    expect(await db.select().from(sessions).where(eq(sessions.userId, user.id))).toHaveLength(0);
    expect(await signIn(db, user.email, "reseller pass 123", { ...ctx, ip: "10.8.10.2" }))
      .toMatchObject({ ok: false, code: "pending_approval" });
    const logs = await db.select({ targetId: auditLogs.targetId }).from(auditLogs).where(eq(auditLogs.action, "user.role_changed"));
    expect(logs).toContainEqual({ targetId: user.id });
  });

  it("creates a pending supplier application and its main warehouse when changing a customer role", async () => {
    const [user] = await db.insert(users).values({
      email: "promote-supplier@acc.test",
      fullName: "Promote Supplier",
      status: "active",
      emailVerifiedAt: new Date(),
    }).returning();
    await db.insert(userRoles).values({ userId: user.id, role: "customer" });

    const result = await accounts.changeUserRole(db, superAdminA, {
      userId: user.id,
      role: "supplier_owner",
      businessName: "Pending Supplier Co",
      district: "Colombo",
      address: "1 Main Street",
      acceptTerms: true,
    }, ctx);

    expect(result.pendingApproval).toBe(true);
    const [role] = await db.select().from(userRoles).where(eq(userRoles.userId, user.id));
    expect(role.role).toBe("supplier_owner");
    const [org] = await db.select().from(organizations).where(eq(organizations.id, role.organizationId!));
    expect(org).toMatchObject({ name: "Pending Supplier Co", status: "pending_verification" });
    const [warehouse] = await db.select().from(warehouses).where(eq(warehouses.organizationId, org.id));
    expect(warehouse).toMatchObject({ code: "MAIN", name: "Main store" });
  });
});
