import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { testDb } from "../support/db";
import type { Db } from "@/server/db/client";
import { auditLogs, emailOutbox, organizations, shops, userRoles, users } from "@/server/db/schema";
import { emailPeople, listPeople, PEOPLE_EMAILS_PER_DAY } from "@/server/admin/messages";
import { intlPhone, messageBody } from "@/lib/people-message";
import type { Actor } from "@/server/auth/actor";
import type { Role } from "@/server/auth/rbac";

let db: Db, close: () => Promise<void>;
const id: Record<string, string> = {};
const staff = (role: Role): Actor => ({ userId: id.admin, grants: [{ role, shopId: null, organizationId: null }] as Actor["grants"] });
const user = async (name: string, status: "active" | "suspended" | "pending_verification" = "active") =>
  (id[name] = (await db.insert(users).values({ email: `${name}@people.test`, fullName: name, phone: "0771234567", status }).returning({ id: users.id }))[0].id);
const shop = async (name: string, status: "approved" | "pending_approval" | "suspended") => {
  const [s] = await db.insert(shops).values({ ownerUserId: id[name], name: `${name} shop`, handle: `${name}-shop`, status }).returning({ id: shops.id });
  await db.insert(userRoles).values({ userId: id[name], role: "seller", shopId: s.id });
};
const org = async (name: string, status: "approved" | "rejected") => {
  const [o] = await db.insert(organizations).values({ name: `${name} co`, status }).returning({ id: organizations.id });
  await db.insert(userRoles).values({ userId: id[name], role: "supplier_owner", organizationId: o.id });
};
beforeAll(async () => {
  ({ db, close } = await testDb());
  await user("admin"); await db.insert(userRoles).values({ userId: id.admin, role: "platform_admin" });
  await user("reseller"); await shop("reseller", "approved");
  await user("waiting", "pending_verification"); await shop("waiting", "pending_approval");
  await user("supplier"); await org("supplier", "approved");
  await user("blocked", "suspended"); await org("blocked", "approved");
  await user("refused"); await org("refused", "rejected");
});
afterAll(async () => close());
const input = { subject: "Sign in", message: "Your account is ready.", link: true };

describe("message people", () => {
  it("lists suppliers and resellers, without staff, blocked or refused accounts", async () => {
    const p = await listPeople(db, staff("platform_admin"));
    expect(p.map((x) => [x.name, x.kinds[0], x.approved]).sort()).toEqual([["reseller", "Reseller", true], ["supplier", "Supplier", true], ["waiting", "Reseller", false]]);
  });
  it("is only for staff who manage users", async () => {
    await expect(listPeople(db, staff("support_officer"))).rejects.toThrow();
    await expect(emailPeople(db, staff("support_officer"), { ids: [id.reseller], ...input }, {})).rejects.toThrow();
  });
  it("emails each person on their own, and only people on the list", async () => {
    const r = await emailPeople(db, staff("platform_admin"), { ids: [id.reseller, id.waiting, id.blocked, id.admin], ...input }, {});
    expect(r.sent.sort()).toEqual([id.reseller, id.waiting].sort());
    const mails = await db.select().from(emailOutbox).where(eq(emailOutbox.template, "staff_message"));
    expect(mails.map((m) => m.toAddress).sort()).toEqual(["reseller@people.test", "waiting@people.test"]);
    expect(mails.find((m) => m.toAddress.startsWith("reseller"))!.bodyText).toMatch(/^Hello reseller,\n\nYour account is ready\.\n\nSign in here:\nhttps?:\/\/\S+\/signin\n/);
    expect(mails.find((m) => m.toAddress.startsWith("waiting"))!.bodyText).toContain("Once it is approved, sign in here:");
    expect(await db.select().from(auditLogs).where(eq(auditLogs.action, "admin.people_emailed"))).toHaveLength(1);
  });
  it("needs a title and a message, and stops at the daily limit", async () => {
    await expect(emailPeople(db, staff("platform_admin"), { ids: [id.reseller], ...input, message: " " }, {})).rejects.toThrow(/Write your message/);
    await expect(emailPeople(db, staff("platform_admin"), { ids: [id.reseller], ...input, subject: "" }, {})).rejects.toThrow(/title/);
    const { rateLimit } = await import("@/server/auth/service");
    const now = new Date("2030-01-01T05:00:00Z");
    for (let i = 0; i < PEOPLE_EMAILS_PER_DAY; i++) await rateLimit(db, "people-email", PEOPLE_EMAILS_PER_DAY, 24 * 3600_000, now);
    expect(await emailPeople(db, staff("platform_admin"), { ids: [id.reseller], ...input }, { now })).toEqual({ sent: [], failed: [], full: true });
  });
  it("writes phone numbers the way WhatsApp needs them, and can leave the link out", () => {
    expect([intlPhone("0771234567"), intlPhone("+94 77 123 4567"), intlPhone("0112345678"), intlPhone(null)]).toEqual(["94771234567", "94771234567", null, null]);
    expect(messageBody({ name: "Nimal", approved: true }, "Hi", false, "https://x.test")).toBe("Hello Nimal,\n\nHi\n\nGloma Online");
  });
});
