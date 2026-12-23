import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { testDb } from "../support/db";
import type { Db } from "@/server/db/client";
import { emailOutbox, helpMessages, users } from "@/server/db/schema";
import type { Ctx } from "@/server/auth/service";
import { HELP_PER_HOUR, listHelp, newHelpCount, sendCustomerHelp, sendHelpRequest, setHelpDone } from "@/server/support/service";
import { customerHelpSchema, helpSchema } from "@/server/support/topics";
import { supportEmail } from "@/server/env";

let db: Db, close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await testDb());
  await db.insert(users).values({ id: from.userId, email: from.email, fullName: from.name });
});
afterAll(async () => { vi.unstubAllEnvs(); await close(); });
const ctx: Ctx = { ip: "10.7.0.1", userAgent: "vitest" };
const from = { userId: "00000000-0000-4000-8000-000000000071", name: "Nimal Perera", email: "nimal@help.test", area: "Reseller" as const, place: "Nimal Mart" };
const msg = helpSchema.parse({ topic: "Orders and delivery", subject: "Parcel not picked up", message: "The courier did not come for order ST-1001 today.", orderRef: "ST-1001" });

describe("help messages from resellers and suppliers", () => {
  it("checks the form", () => {
    expect(helpSchema.safeParse({ topic: "Gossip", subject: "Hi", message: "short" }).success).toBe(false);
    expect(helpSchema.safeParse({ topic: "My account", subject: "Can't sign in", message: "The page says my password is wrong." }).success).toBe(true);
  });

  it("sends to Gloma Online's inbox unless SUPPORT_EMAIL points elsewhere", () => {
    vi.stubEnv("SUPPORT_EMAIL", "");
    expect(supportEmail()).toBe("glomaint2025@gmail.com");
    vi.stubEnv("SUPPORT_EMAIL", "help@gloma.test");
    expect(supportEmail()).toBe("help@gloma.test");
  });

  it("emails the team (reply goes to the sender) and sends the sender a copy with a reference", async () => {
    const ref = await sendHelpRequest(db, from, msg, ctx);
    expect(ref).toMatch(/^HLP-[0-9A-F]{6}$/);
    const [toTeam] = await db.select().from(emailOutbox).where(eq(emailOutbox.template, "help_request"));
    expect(toTeam.toAddress).toBe("help@gloma.test");
    expect(toTeam.subject).toBe(`[Reseller] Parcel not picked up (${ref})`);
    expect(toTeam.bodyText).toContain("Nimal Perera <nimal@help.test>");
    expect(toTeam.bodyText).toContain("Order: ST-1001");
    const [receipt] = await db.select().from(emailOutbox).where(eq(emailOutbox.template, "help_receipt"));
    expect(receipt.toAddress).toBe("nimal@help.test");
    expect(receipt.subject).toContain(ref);
  });

  it(`stops after ${HELP_PER_HOUR} messages an hour`, async () => {
    for (let i = 1; i < HELP_PER_HOUR; i++) await sendHelpRequest(db, from, msg, ctx);
    await expect(sendHelpRequest(db, from, msg, ctx)).rejects.toThrow(/several messages/);
  });

  it("keeps every message for Admin > Help messages, even with no support inbox", async () => {
    const [m] = await db.select().from(helpMessages).limit(1);
    expect(m).toMatchObject({ area: "Reseller", name: "Nimal Perera", place: "Nimal Mart", orderRef: "ST-1001", doneAt: null });
  });
});

describe("help messages from customers", () => {
  const ask = customerHelpSchema.parse({ topic: "Wrong or damaged item", message: "The mug came broken in two pieces.", orderRef: "", name: "Kamala", phone: "077 123 4567", email: "kamala@help.test" });
  const staff = { userId: from.userId, grants: [{ role: "support_officer" as const, organizationId: null, shopId: null }] };
  const seller = { userId: from.userId, grants: [{ role: "seller" as const, organizationId: null, shopId: from.userId }] };

  it("needs a way to reach them", () => {
    expect(customerHelpSchema.safeParse({ ...ask, phone: "12" }).success).toBe(false);
    expect(customerHelpSchema.safeParse({ ...ask, name: "" }).success).toBe(false);
    expect(customerHelpSchema.safeParse({ ...ask, email: "" }).success).toBe(true);
  });

  it("reaches staff and the inbox, but sends no mail to the address typed", async () => {
    const before = await newHelpCount(db);
    const ref = await sendCustomerHelp(db, ask, ctx);
    expect(await newHelpCount(db)).toBe(before + 1);
    expect((await db.select().from(emailOutbox).where(eq(emailOutbox.toAddress, "kamala@help.test"))).length).toBe(0);
    const [top] = await listHelp(db, staff, "new");
    expect(top.m).toMatchObject({ ref, area: "Customer", phone: "0771234567" });

    await expect(listHelp(db, seller)).rejects.toThrow();
    await expect(setHelpDone(db, seller, top.m.id, true, ctx)).rejects.toThrow();
    await setHelpDone(db, staff, top.m.id, true, ctx);
    expect(await newHelpCount(db)).toBe(before);
    expect((await listHelp(db, staff, "done")).map((r) => r.m.ref)).toEqual([ref]);
  });

  it("stops one number from flooding", async () => {
    for (let i = 1; i < HELP_PER_HOUR; i++) await sendCustomerHelp(db, ask, ctx);
    await expect(sendCustomerHelp(db, { ...ask, phone: "+94771234567" }, ctx)).rejects.toThrow(/several messages/);
  });
});
