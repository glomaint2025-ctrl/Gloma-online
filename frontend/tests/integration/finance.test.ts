/**
 * Money: settlements, withdrawals, dispute holds, return charges and bank numbers.
 * Runs on PGlite, which does one transaction at a time. To test requests that really arrive together, point it at an empty,
 * disposable PostgreSQL:  TEST_DATABASE_URL=postgres://… npx vitest run tests/integration/finance.test.ts
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { openDatabase, type Db } from "@/server/db/open";
import {
  bankAccounts, categories, disputes, fulfilmentGroups, inventoryBalances, ledgerEntries, orderFinancials, orderItems, orders, organizations,
  products, productVariants, shops, userRoles, users, warehouses, withdrawalRequests,
} from "@/server/db/schema";
import { grantsOf, type Ctx } from "@/server/auth/service";
import type { Actor } from "@/server/auth/actor";
import type { Role } from "@/server/auth/rbac";
import * as fin from "@/server/finance/service";
import * as ret from "@/server/returns/service";
import { UNREADABLE } from "@/server/finance/bank-number";
import { encrypt } from "@/server/lib/crypto";

let db: Db, close: () => Promise<void>;
const ctx: Ctx = { ip: "10.9.0.7", userAgent: "vitest" };
const LKR = (n: number) => n * 100;
const BANK = { bankName: "Test Bank", branchName: "Kandy", accountName: "Test Person", accountNumber: "0011223344" };
let financeA: Actor, financeB: Actor, support: Actor, variantId: string, productId: string, warehouseId: string;
let n = 0;

async function user(role: Role, scope: { shopId?: string; organizationId?: string } = {}): Promise<Actor> {
  const [u] = await db.insert(users).values({ email: `u${++n}@fin.test`, fullName: role, status: "active" }).returning();
  await db.insert(userRoles).values({ userId: u.id, role, ...scope });
  return { userId: u.id, grants: await grantsOf(db, u.id) };
}
/** A shop with its owner; each test gets its own so balances don't mix. */
async function shop() {
  const [u] = await db.insert(users).values({ email: `s${++n}@fin.test`, fullName: "Seller", status: "active" }).returning();
  const [s] = await db.insert(shops).values({ ownerUserId: u.id, name: `Shop ${n}`, handle: `fin-shop-${n}`, status: "approved" }).returning();
  await db.insert(userRoles).values({ userId: u.id, role: "seller", shopId: s.id });
  return { id: s.id, actor: { userId: u.id, grants: await grantsOf(db, u.id) } as Actor };
}
let org: string;
/** The brief's example order: customer pays 2,500; supplier 1,500, courier 350, Gloma Online 300, reseller 350. */
async function order(shopId: string | null, status: "delivered" | "dispatched" = "delivered") {
  const reference = `ST-${String(++n).padStart(8, "0")}`;
  const [o] = await db.insert(orders).values({
    reference, shopId, channel: shopId ? "shop" : "marketplace", status, paymentStatus: "cod_awaiting_collection", customerName: "Kamal", customerPhone: "0771234567",
    address: "12 Temple Road", city: "Kandy", district: "Kandy", itemsCents: LKR(2500), deliveryChargeCents: 0, totalCents: LKR(2500), codAmountCents: LKR(2500),
    idempotencyKey: `fin-${n}-abcdefghijkl`, accessTokenHash: `h${n}`,
  }).returning();
  const [g] = await db.insert(fulfilmentGroups).values({ orderId: o.id, organizationId: org, number: 1, status, codAmountCents: LKR(2500) }).returning();
  await db.insert(orderItems).values({ orderId: o.id, groupId: g.id, productId, variantId, productName: "Lamp", sku: "LAMP", qty: 1, unitPriceCents: LKR(2500), unitCostCents: LKR(1500), unitSmartCents: LKR(1800) });
  await db.insert(orderFinancials).values({
    orderId: o.id, salesCents: LKR(2500), supplierCostCents: LKR(1500), platformMarginCents: LKR(300), retailMarginCents: shopId ? 0 : LKR(700),
    deliveryCostCents: LKR(350), deliveryChargeCents: 0, sellerGrossCents: shopId ? LKR(700) : 0, sellerEstimatedCents: shopId ? LKR(350) : 0,
  });
  return { id: o.id, reference };
}
const credit = (shopId: string, amountCents: number) => db.insert(ledgerEntries).values({ ownerType: "shop", ownerId: shopId, bucket: "available", kind: "adjustment", amountCents });
const balances = (shopId: string) => fin.getAccountBalances(db, "shop", shopId);
/** Runs calls together; returns how many succeeded. */
const together = async (calls: (() => Promise<unknown>)[]) => (await Promise.allSettled(calls.map((c) => c()))).filter((r) => r.status === "fulfilled").length;

beforeAll(async () => {
  ({ db, close } = await openDatabase(process.env.TEST_DATABASE_URL ?? "pglite:memory", { migrate: true }));
  financeA = await user("finance_officer");
  financeB = await user("finance_officer");
  support = await user("support_officer");
  [{ id: org }] = await db.insert(organizations).values({ name: "Supplier", status: "approved" }).returning();
  const [c] = await db.insert(categories).values({ name: "Lamps", slug: "lamps" }).returning();
  [{ id: productId }] = await db.insert(products).values({ organizationId: org, categoryId: c.id, name: "Lamp", slug: "lamp", status: "approved" }).returning();
  [{ id: variantId }] = await db.insert(productVariants).values({ productId, organizationId: org, sku: "LAMP", costCents: LKR(1500), smartCents: LKR(1800) }).returning();
  [{ id: warehouseId }] = await db.insert(warehouses).values({ organizationId: org, code: "MAIN", name: "Main" }).returning();
});
afterAll(() => close());

describe("settlement", () => {
  it("splits a settled order as in the brief, once", async () => {
    const s = await shop(), o = await order(s.id);
    expect((await balances(s.id)).pendingCents).toBe(LKR(350));
    const before = await fin.getAccountBalances(db, "organization", org);
    expect(await together(Array.from({ length: 5 }, (_, i) => () => fin.reconcileDeliveredOrder(db, financeA, o.id, `BANK-${i}`, ctx)))).toBe(1);
    expect(await balances(s.id)).toMatchObject({ pendingCents: 0, availableCents: LKR(350) });
    expect((await fin.getAccountBalances(db, "organization", org)).availableCents - before.availableCents).toBe(LKR(1500));
    const rows = await db.select().from(ledgerEntries).where(eq(ledgerEntries.orderId, o.id));
    expect(rows).toHaveLength(3);
    expect(rows.find((r) => r.ownerType === "platform")!.amountCents).toBe(LKR(300));
  });
  it("refuses an order that isn't delivered, and staff without the permission", async () => {
    const s = await shop(), o = await order(s.id, "dispatched");
    await expect(fin.reconcileDeliveredOrder(db, financeA, o.id, "BANK-1", ctx)).rejects.toThrow(/Only delivered/);
    await expect(fin.reconcileDeliveredOrder(db, support, o.id, "BANK-1", ctx)).rejects.toThrow(/access/);
  });
});

describe("withdrawals", () => {
  it("can't take out more than the balance, however many requests arrive together", async () => {
    const s = await shop();
    await credit(s.id, LKR(1500));
    await fin.saveBankAccount(db, s.actor, "shop", s.id, BANK, ctx);
    expect(await together(Array.from({ length: 5 }, (_, i) => () => fin.requestWithdrawal(db, s.actor, "shop", s.id, LKR(1000), `k${n}-${i}`, ctx)))).toBe(1);
    expect(await balances(s.id)).toMatchObject({ availableCents: LKR(500), withdrawalRequestedCents: LKR(1000) });
  });
  it("treats a repeated request as the same one, but never another owner's", async () => {
    const s = await shop(), other = await shop();
    for (const x of [s, other]) { await credit(x.id, LKR(5000)); await fin.saveBankAccount(db, x.actor, "shop", x.id, BANK, ctx); }
    const key = `same-${n}`;
    expect(await together(Array.from({ length: 3 }, () => () => fin.requestWithdrawal(db, s.actor, "shop", s.id, LKR(1000), key, ctx)))).toBe(3);
    expect((await balances(s.id)).availableCents).toBe(LKR(4000));
    await expect(fin.requestWithdrawal(db, other.actor, "shop", other.id, LKR(1000), key, ctx)).rejects.toThrow(/Refresh/);
  });
  it("is paid once, by a second person, or returned once", async () => {
    const s = await shop();
    await credit(s.id, LKR(3000));
    await fin.saveBankAccount(db, s.actor, "shop", s.id, BANK, ctx);
    const w = await fin.requestWithdrawal(db, s.actor, "shop", s.id, LKR(2000), `pay-${n}`, ctx);
    await expect(fin.approveAndPayWithdrawal(db, financeB, w.id, "TRF-1", ctx)).rejects.toThrow(/review/);
    await fin.reviewWithdrawal(db, financeA, w.id, ctx);
    await expect(fin.approveAndPayWithdrawal(db, financeA, w.id, "TRF-1", ctx)).rejects.toThrow(/Dual approval/);
    expect(await together([
      () => fin.approveAndPayWithdrawal(db, financeB, w.id, "TRF-1", ctx), () => fin.approveAndPayWithdrawal(db, financeB, w.id, "TRF-2", ctx),
      () => fin.rejectWithdrawal(db, financeA, w.id, "Wrong name", ctx),
    ])).toBe(1);
    const b = await balances(s.id);
    expect(b.withdrawalRequestedCents).toBe(0);
    expect(b.availableCents + b.withdrawnCents).toBe(LKR(3000));
  });
});

describe("dispute holds", () => {
  const dispute = (orderReference: string, holdCents: number, holdFrom?: ret.HoldFrom) => ret.createDispute(db, support, { orderReference, subject: "Broken lamp", description: "Customer says it arrived broken", holdCents, holdFrom }, ctx);
  it("keeps held money from being withdrawn, then releases it once", async () => {
    const s = await shop(), o = await order(s.id);
    await credit(s.id, LKR(2000));
    await fin.saveBankAccount(db, s.actor, "shop", s.id, BANK, ctx);
    const d = await dispute(o.reference, LKR(1500));
    expect(await balances(s.id)).toMatchObject({ availableCents: LKR(500), holdCents: LKR(1500) });
    await expect(fin.requestWithdrawal(db, s.actor, "shop", s.id, LKR(1000), `held-${n}`, ctx)).rejects.toThrow(/up to/);
    expect(await together(Array.from({ length: 4 }, () => () => ret.resolveDispute(db, support, d.id, "Replaced it", ctx)))).toBe(1);
    expect(await balances(s.id)).toMatchObject({ availableCents: LKR(2000), holdCents: 0 });
  });
  it("holds against an order that isn't settled yet, and can deduct", async () => {
    const s = await shop(), o = await order(s.id);
    const d = await dispute(o.reference, LKR(350));
    await fin.reconcileDeliveredOrder(db, financeA, o.id, "BANK-9", ctx);
    expect(await balances(s.id)).toMatchObject({ availableCents: 0, holdCents: LKR(350) });
    await ret.resolveDispute(db, support, d.id, "Reseller's mistake", ctx, "deduct");
    expect(await balances(s.id)).toMatchObject({ availableCents: 0, holdCents: 0 });
  });
  it("can hold from the supplier, and checks the order and amount", async () => {
    const s = await shop(), o = await order(s.id), own = await order(null);
    const before = await fin.getAccountBalances(db, "organization", org);
    const d = await dispute(o.reference, LKR(1500), "supplier");
    expect((await fin.getAccountBalances(db, "organization", org)).holdCents - before.holdCents).toBe(LKR(1500));
    expect((await balances(s.id)).holdCents).toBe(0);
    await ret.resolveDispute(db, support, d.id, "Settled", ctx);
    expect(await fin.getAccountBalances(db, "organization", org)).toEqual({ ...before, pendingCents: expect.any(Number) });
    await expect(dispute("", LKR(100))).rejects.toThrow(/Enter the order/);
    await expect(dispute(o.reference, LKR(2501))).rejects.toThrow(/at most/);
    await expect(dispute(own.reference, LKR(100))).rejects.toThrow(/no reseller/);
    await expect(dispute(o.reference, Number.NaN)).rejects.toThrow(/positive number/);
  });
  it("a dispute without a hold touches no balance", async () => {
    const s = await shop(), o = await order(s.id), d = await dispute(o.reference, 0);
    await ret.resolveDispute(db, support, d.id, "Talked it over", ctx, "deduct");
    expect(await db.select().from(ledgerEntries).where(eq(ledgerEntries.ownerId, s.id))).toHaveLength(0);
    expect((await db.select().from(disputes).where(eq(disputes.id, d.id)))[0].status).toBe("resolved");
  });
});

describe("returns", () => {
  it("restocks and charges the return fee once", async () => {
    const s = await shop(), o = await order(s.id);
    const rc = await ret.openReturnCase(db, support, o.reference, "customer_refused", LKR(350), ctx);
    await ret.receiveReturnAtWarehouse(db, support, rc.id, warehouseId, ctx);
    expect(await together(Array.from({ length: 4 }, () => () => ret.inspectReturn(db, support, rc.id, "good", "", 0, ctx)))).toBe(1);
    expect((await balances(s.id)).availableCents).toBe(LKR(-350));
    expect((await db.select().from(inventoryBalances).where(eq(inventoryBalances.variantId, variantId)))[0].onHand).toBe(1);
  });
  it("an order is either settled or returned, never both", async () => {
    const s = await shop(), o = await order(s.id);
    expect(await together([() => fin.reconcileDeliveredOrder(db, financeA, o.id, "BANK-7", ctx), () => ret.openReturnCase(db, support, o.reference, "damaged", 0, ctx)])).toBe(1);
  });
});

describe("bank account numbers", () => {
  it("are stored encrypted and shown only where needed", async () => {
    const s = await shop();
    await fin.saveBankAccount(db, s.actor, "shop", s.id, BANK, ctx);
    const [stored] = await db.select().from(bankAccounts).where(eq(bankAccounts.ownerId, s.id));
    expect(stored.accountNumber).toMatch(/^v1\./);
    expect(stored.accountNumber).not.toContain(BANK.accountNumber);
    expect((await fin.getBankAccount(db, "shop", s.id))!.accountNumber).toBe(BANK.accountNumber);
    await credit(s.id, LKR(1000));
    const w = await fin.requestWithdrawal(db, s.actor, "shop", s.id, LKR(1000), `enc-${n}`, ctx);
    expect((await fin.listOwnerWithdrawals(db, "shop", s.id))[0].accountNumber).toBe("3344");
    expect((await fin.getAdminFinanceData(db)).withdrawals.find((x) => x.id === w.id)!.accountNumber).toBe(BANK.accountNumber);
  });
  it("saved before encryption still read; one that can't be read is never paid", async () => {
    const s = await shop();
    await fin.saveBankAccount(db, s.actor, "shop", s.id, BANK, ctx);
    await credit(s.id, LKR(1000));
    const w = await fin.requestWithdrawal(db, s.actor, "shop", s.id, LKR(1000), `old-${n}`, ctx);
    await fin.reviewWithdrawal(db, financeA, w.id, ctx);
    const set = (accountNumber: string) => db.update(bankAccounts).set({ accountNumber }).where(eq(bankAccounts.ownerId, s.id));
    await set("99887766");
    expect((await fin.getBankAccount(db, "shop", s.id))!.accountNumber).toBe("99887766");
    await set(encrypt("123456", Buffer.alloc(32, 1)));
    expect((await fin.getBankAccount(db, "shop", s.id))!.accountNumber).toBe(UNREADABLE);
    await expect(fin.approveAndPayWithdrawal(db, financeB, w.id, "TRF-3", ctx)).rejects.toThrow(/can't be read/);
    expect((await db.select().from(withdrawalRequests).where(eq(withdrawalRequests.id, w.id)))[0].status).toBe("reviewed");
  });
});
