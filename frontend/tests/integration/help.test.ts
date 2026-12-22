import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { testDb } from "../support/db";
import type { Db } from "@/server/db/client";
import { emailOutbox, users } from "@/server/db/schema";
import type { Ctx } from "@/server/auth/service";
import { HELP_PER_HOUR, sendHelpRequest } from "@/server/support/service";
import { helpSchema } from "@/server/support/topics";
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
});
