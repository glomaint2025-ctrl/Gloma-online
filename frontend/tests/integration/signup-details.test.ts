import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { testDb } from "../support/db";
import type { Db } from "@/server/db/client";
import { organizations, sellerProfiles, users } from "@/server/db/schema";
import { bankAccounts } from "@/server/db/schema/finance";
import * as auth from "@/server/auth/service";
import * as supplier from "@/server/supplier/service";
import { openAccountNumber } from "@/server/finance/bank-number";
import { nicSchema, sellerDetailsSchema, sellerSignupSchema, supplierDetailsSchema, supplierSignupSchema } from "@/server/auth/validation";

let db: Db, close: () => Promise<void>;
beforeAll(async () => ({ db, close } = await testDb()));
afterAll(async () => close());
const ctx = (ip: string): auth.Ctx => ({ ip, userAgent: "vitest" });
const APP = "http://localhost:3100";
const BANK = { bankName: "Commercial Bank", branchName: "Kandy", accountName: "N Perera", accountNumber: "8001 2345 67" };

describe("sign-up details from the developer brief", () => {
  it("checks Sri Lankan NIC numbers, old and new", () => {
    expect(nicSchema.parse(" 901234567v ")).toBe("901234567V");
    expect(nicSchema.parse("199012345678")).toBe("199012345678");
    expect(nicSchema.safeParse("12345").success).toBe(false);
  });

  it("a reseller needs NIC and address; where they sell and bank are optional", () => {
    const base = { fullName: "Nimal", email: "n@x.test", phone: "0771234567", password: "letters and 123", shopName: "Nimal Mart", district: "Kandy", acceptTerms: true };
    const bad = sellerSignupSchema.safeParse(base);
    expect(bad.success).toBe(false);
    const ok = sellerSignupSchema.safeParse({ ...base, nic: "901234567V", address: "12 Lake Rd, Kandy", sellChannels: ["Facebook", "TikTok"] });
    expect(ok.success).toBe(true);
    expect(sellerSignupSchema.safeParse({ ...base, nic: "901234567V", address: "12 Lake Rd, Kandy", sellChannels: ["Myspace"] }).success).toBe(false);
    // Where they sell is asked later on My details, not at sign-up.
    expect(sellerSignupSchema.safeParse({ ...base, nic: "901234567V", address: "12 Lake Rd, Kandy" }).success).toBe(true);
  });

  it("saves the reseller's NIC, channels and an encrypted bank account", async () => {
    const r = await auth.registerSeller(db, {
      fullName: "Nimal Perera", email: "nimal@sd.test", phone: "0771234567", password: "letters and 123", shopName: "Nimal Mart", district: "Kandy",
      nic: "901234567V", address: "12 Lake Rd, Kandy", sellChannels: ["Facebook", "WhatsApp"], bank: BANK, acceptTerms: true,
    }, ctx("10.9.0.1"), { autoApprove: false, appUrl: APP });
    expect(r.ok).toBe(true); if (!r.ok) return;
    const [p] = await db.select().from(sellerProfiles).where(eq(sellerProfiles.userId, r.value.userId));
    expect(p).toMatchObject({ nic: "901234567V", address: "12 Lake Rd, Kandy", sellChannels: ["Facebook", "WhatsApp"] });
    const [b] = await db.select().from(bankAccounts).where(and(eq(bankAccounts.ownerType, "shop"), eq(bankAccounts.ownerId, r.value.shopId)));
    expect(b.accountNumber).not.toContain("80012345");
    expect(openAccountNumber(b.accountNumber)).toBe("8001234567");
  });

  it("a supplier must give a bank account and, when shipping themselves, a warehouse", () => {
    const base = { fullName: "Owner", email: "o@x.test", phone: "0771234567", password: "supplier pass 1", businessName: "Supp Co", district: "Colombo", address: "1 Main St", acceptTerms: true };
    const noBank = supplierSignupSchema.safeParse({ ...base, fulfilment: "gloma_fulfilment" });
    expect(noBank.success).toBe(false);
    const noWh = supplierSignupSchema.safeParse({ ...base, fulfilment: "supplier_direct", bank: BANK });
    expect(noWh.success).toBe(false);
    if (!noWh.success) expect(noWh.error.issues.map((i) => i.path[0])).toContain("warehouseAddress");
    expect(supplierSignupSchema.safeParse({ ...base, fulfilment: "gloma_fulfilment", bank: BANK }).success).toBe(true);
    // Delivery is not asked at sign-up; the supplier picks it later.
    expect(supplierSignupSchema.safeParse({ ...base, bank: BANK }).success).toBe(true);
  });

  it("saves the supplier's warehouse, fulfilment, agreement and bank", async () => {
    const out = await supplier.registerSupplier(db, {
      fullName: "Kamal Silva", email: "kamal@sd.test", phone: "0771234567", password: "supplier pass 1", businessName: "Silva Traders", district: "Colombo", address: "1 Main St",
      fulfilment: "supplier_direct", warehouseAddress: "5 Store Lane, Kelaniya", warehouseDistrict: "Gampaha", bank: BANK, acceptTerms: true,
    }, ctx("10.9.0.2"), { appUrl: APP });
    const [o] = await db.select().from(organizations).where(eq(organizations.id, out.organizationId));
    expect(o).toMatchObject({ ownerName: "Kamal Silva", fulfilment: "supplier_direct", warehouseAddress: "5 Store Lane, Kelaniya", warehouseDistrict: "Gampaha", agreementVersion: supplier.SUPPLIER_AGREEMENT_VERSION });
    expect(o.agreementAcceptedAt).toBeInstanceOf(Date);
    const [b] = await db.select().from(bankAccounts).where(and(eq(bankAccounts.ownerType, "organization"), eq(bankAccounts.ownerId, o.id)));
    expect(openAccountNumber(b.accountNumber)).toBe("8001234567");
    const [u] = await db.select().from(users).where(eq(users.email, "kamal@sd.test"));
    expect(u).toBeTruthy();
  });

  it("a supplier owner can change warehouse and delivery later; others can't", async () => {
    const [o] = await db.select().from(organizations).where(eq(organizations.name, "Silva Traders"));
    const [u] = await db.select().from(users).where(eq(users.email, "kamal@sd.test"));
    const owner = { userId: u.id, grants: [{ role: "supplier_owner" as const, organizationId: o.id, shopId: null }] };
    const d = supplierDetailsSchema.parse({ businessName: "Silva Traders Pvt", district: "Colombo", address: "1 Main St", fulfilment: "gloma_fulfilment" });
    const r = await supplier.updateSupplierDetails(db, owner, o.id, d, ctx("10.9.0.3"));
    expect(r.changed).toEqual(expect.arrayContaining(["name", "fulfilment", "warehouseAddress"]));
    const [after] = await db.select().from(organizations).where(eq(organizations.id, o.id));
    expect(after).toMatchObject({ name: "Silva Traders Pvt", fulfilment: "gloma_fulfilment", warehouseAddress: null });
    // The details page no longer asks about delivery: saving without it keeps what is stored.
    const plain = supplierDetailsSchema.parse({ businessName: "Silva Traders Lanka", district: "Colombo", address: "1 Main St" });
    expect((await supplier.updateSupplierDetails(db, owner, o.id, plain, ctx("10.9.0.3"))).changed).toEqual(["name"]);
    const [kept] = await db.select().from(organizations).where(eq(organizations.id, o.id));
    expect(kept).toMatchObject({ name: "Silva Traders Lanka", fulfilment: "gloma_fulfilment" });
    const stranger = { userId: u.id, grants: [{ role: "supplier_owner" as const, organizationId: "00000000-0000-0000-0000-000000000000", shopId: null }] };
    await expect(supplier.updateSupplierDetails(db, stranger, o.id, d, ctx("10.9.0.3"))).rejects.toThrow();
    await db.update(organizations).set({ status: "under_review" }).where(eq(organizations.id, o.id));
    await expect(supplier.updateSupplierDetails(db, owner, o.id, d, ctx("10.9.0.3"))).rejects.toThrow(/reviewing/);
  });

  it("a reseller can change NIC, address, district and channels later", async () => {
    const [u] = await db.select().from(users).where(eq(users.email, "nimal@sd.test"));
    const d = sellerDetailsSchema.parse({ nic: "199012345678", address: "45 Hill St, Galle", district: "Galle", sellChannels: ["Instagram"] });
    await auth.updateSellerDetails(db, { userId: u.id, grants: [{ role: "seller", shopId: "x", organizationId: null }] } as never, d, ctx("10.9.0.4"));
    const [p] = await db.select().from(sellerProfiles).where(eq(sellerProfiles.userId, u.id));
    expect(p).toMatchObject({ nic: "199012345678", district: "Galle", sellChannels: ["Instagram"] });
    await expect(auth.updateSellerDetails(db, { userId: u.id, grants: [] }, d, ctx("10.9.0.4"))).rejects.toThrow();
  });
});
