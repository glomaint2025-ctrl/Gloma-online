/** Partner stores (OnlineXco): orders over the API and outgoing webhooks. TEST_DATABASE_URL works as in finance.test.ts. */
import { createHmac } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { openDatabase, type Db } from "@/server/db/open";
import {
  apiConnections, auditLogs, categories, courierProviders, fulfilmentGroups, inventoryBalances, orderFinancials, orderItems, orders, organizations, platformSettings,
  products, productVariants, shipments, shops, users, warehouses, webhookDeliveries,
} from "@/server/db/schema";
import type { Ctx } from "@/server/auth/service";
import { encrypt, sha256 } from "@/server/lib/crypto";
import { encryptionKey } from "@/server/env";
import { placeCheckout, SETTING } from "@/server/orders/service";
import { authenticatePartner, readOrder, submitOrder } from "@/server/integrations/partner-api";
import { retryDelivery, RETRY_AFTER, runWebhooks, sendTest } from "@/server/integrations/webhooks";
import { isPublicAddress, webhookUrlProblem, type Post } from "@/server/integrations/webhook-http";

let db: Db, close: () => Promise<void>;
const ctx: Ctx = { ip: "10.9.0.8", userAgent: "vitest" };
const SECRET = Buffer.alloc(32, 9), HOOK = "whsec_test";
const LKR = (n: number) => n * 100;
const ALL = "products:read,inventory:read,orders:read,orders:write,tracking:read,finance:read";
let n = 0, variantId: string, productId: string, warehouseId: string;

async function store(over: Partial<typeof apiConnections.$inferInsert> = {}) {
  const [u] = await db.insert(users).values({ email: `p${++n}@partner.test`, fullName: "Seller", status: "active" }).returning();
  const [s] = await db.insert(shops).values({ ownerUserId: u.id, name: `Shop ${n}`, handle: `partner-${n}`, status: "approved" }).returning();
  const key = `gloma_live_${n}`;
  const [c] = await db.insert(apiConnections).values({ name: "OnlineXco", shopId: s.id, keyPrefix: "gloma_live_", keyHash: sha256(key), scopes: ALL, ...over }).returning();
  return { key, shopId: s.id, id: c.id, partner: { connectionId: c.id, name: "OnlineXco", shopId: s.id } };
}
const hooked = () => store({ webhookUrl: "https://store.example.com/hook", webhookSecret: encrypt(HOOK, encryptionKey()) });
const body = (over: Record<string, unknown> = {}) => ({
  externalId: "OX-1", customer: { name: "Kamal Perera", phone: "+94 77 123 4567", address: "12 Temple Road", city: "Kandy", district: "kandy" },
  items: [{ sku: "lamp-1", qty: 1, unitPriceCents: LKR(2500) }], ...over,
});
const send = (s: { partner: { connectionId: string; name: string; shopId: string } }, over = {}) => submitOrder(db, s.partner, body(over), SECRET, ctx);
const count = async (shopId: string) => (await db.select().from(orders).where(eq(orders.shopId, shopId))).length;

type Sent = { id: string; event: string; occurredAt: string; data: { items?: Record<string, unknown>[] } & Record<string, unknown> };
/** A store that records what it gets. */
function receiver(status = 200) {
  const got: Sent[] = [], headers: Record<string, string>[] = [], answer = { status };
  const post: Post = async (_url, h, b) => {
    got.push(JSON.parse(b)); headers.push({ ...h, body: b });
    return { status: answer.status, error: answer.status < 300 ? null : `The server answered ${answer.status}` };
  };
  return { answer, got, headers, post };
}

beforeAll(async () => {
  ({ db, close } = await openDatabase(process.env.TEST_DATABASE_URL ?? "pglite:memory", { migrate: true }));
  await db.insert(platformSettings).values([{ key: SETTING.deliveryCost, value: LKR(350) }, { key: SETTING.deliveryCharge, value: LKR(300) }]);
  const [o] = await db.insert(organizations).values({ name: "Supplier", status: "approved" }).returning();
  const [c] = await db.insert(categories).values({ name: "Lamps", slug: "lamps" }).returning();
  [{ id: productId }] = await db.insert(products).values({ organizationId: o.id, categoryId: c.id, name: "Lamp", slug: "lamp", status: "approved" }).returning();
  [{ id: variantId }] = await db.insert(productVariants).values({ productId, organizationId: o.id, sku: "LAMP-1", costCents: LKR(1500), smartCents: LKR(1800), recommendedCents: LKR(2600) }).returning();
  [{ id: warehouseId }] = await db.insert(warehouses).values({ organizationId: o.id, code: "MAIN", name: "Main" }).returning();
  await db.insert(inventoryBalances).values({ variantId, warehouseId, onHand: 10 });
});
afterAll(() => close());
beforeEach(async () => { await db.update(apiConnections).set({ active: false }); }); // only this test's store is connected

describe("API keys", () => {
  it("must be right, active, allowed to do this and linked to a shop", async () => {
    const s = await store();
    expect(await authenticatePartner(db, s.key, "orders:write")).toEqual(s.partner);
    await expect(authenticatePartner(db, null, "orders:write")).rejects.toMatchObject({ status: 401, code: "missing_api_key" });
    await expect(authenticatePartner(db, "gloma_live_wrong", "orders:write")).rejects.toMatchObject({ status: 401 });
    await expect(authenticatePartner(db, (await store({ scopes: "tracking:write:fast" })).key, "orders:write")).rejects.toMatchObject({ status: 403, code: "insufficient_scope" });
    await expect(authenticatePartner(db, (await store({ shopId: null })).key, "orders:write")).rejects.toMatchObject({ status: 403, code: "no_shop" });
    await db.update(apiConnections).set({ active: false }).where(eq(apiConnections.id, s.id));
    await expect(authenticatePartner(db, s.key, "orders:write")).rejects.toMatchObject({ status: 401 });
  });
  it("are limited to 120 requests a minute", async () => {
    const s = await store(), now = new Date("2026-12-21T06:00:00Z");
    for (let i = 0; i < 120; i++) await authenticatePartner(db, s.key, "orders:read", now);
    await expect(authenticatePartner(db, s.key, "orders:read", now)).rejects.toMatchObject({ status: 429 });
  });
});

describe("partner orders", () => {
  it("become the shop's orders, with the usual split, waiting for approval", async () => {
    const s = await store(), r = await send(s, { note: "Gift wrap", expectedTotalCents: LKR(2800) });
    expect(r).toMatchObject({ duplicate: false, order: { externalId: "OX-1", status: "pending_confirmation", itemsCents: LKR(2500), deliveryChargeCents: LKR(300), totalCents: LKR(2800), parcels: [] } });
    const [o] = await db.select().from(orders).where(eq(orders.reference, r.order.reference));
    expect(o).toMatchObject({ shopId: s.shopId, customerPhone: "0771234567", district: "Kandy", sellerNote: "OnlineXco order OX-1\nGift wrap" });
    const [f] = await db.select().from(orderFinancials).where(eq(orderFinancials.orderId, o.id));
    expect(f).toMatchObject({ supplierCostCents: LKR(1500), platformMarginCents: LKR(300), sellerGrossCents: LKR(700) });
    expect(await readOrder(db, s.partner, r.order.reference.toLowerCase())).toEqual(r.order);
    await expect(readOrder(db, (await store()).partner, r.order.reference)).rejects.toMatchObject({ status: 404 });
    expect(JSON.stringify(r.order)).not.toMatch(/Kamal|0771234567|Temple/);
  });
  it("sent several times make one order; another shop can use the same number", async () => {
    const s = await store(), other = await store();
    const all = await Promise.all(Array.from({ length: 5 }, () => send(s)));
    expect(new Set(all.map((r) => r.order.reference)).size).toBe(1);
    expect(all.filter((r) => !r.duplicate)).toHaveLength(1);
    expect((await send(other)).duplicate).toBe(false);
    expect([await count(s.shopId), await count(other.shopId)]).toEqual([1, 1]);
  });
  it("can't be opened through the shop's checkout by guessing the partner's order number", async () => {
    const s = await store(); await send(s);
    const [o] = await db.select().from(orders).where(eq(orders.shopId, s.shopId));
    expect(o.idempotencyKey).toMatch(/^ext-[0-9a-f]{48}$/);
    expect(o.idempotencyKey).not.toBe("ext-" + sha256(`partner-order:${s.shopId}:OX-1`).slice(0, 48));
    await expect(placeCheckout(db, { lines: [], customer: {} as never, idempotencyKey: "ext-" + sha256("OX-1").slice(0, 48) }, SECRET, ctx)).rejects.toThrow(/empty/);
  });
  it("are refused, with nothing saved, when something is wrong", async () => {
    const s = await store();
    const item = (o: Record<string, unknown>) => ({ items: [{ sku: "LAMP-1", qty: 1, unitPriceCents: LKR(2500), ...o }] });
    for (const [over, status, code] of [
      [item({ unitPriceCents: LKR(1799) }), 422, "price"], [item({ qty: 11 }), 409, "out_of_stock"], [item({ sku: "NOPE" }), 409, "unavailable"],
      [item({ variantId }), 400, "validation_error"], [item({ qty: 1.5 }), 400, "validation_error"], [item({ qty: 0 }), 422, "invalid"],
      [{ items: [...item({}).items, ...item({}).items] }, 422, "invalid"], [{ items: [] }, 400, "validation_error"], [{ externalId: "" }, 400, "validation_error"],
      [{ customer: { ...body().customer, phone: "12" } }, 400, "validation_error"],
    ] as const) await expect(send(s, over)).rejects.toMatchObject({ status, code });
    await expect(send(s, { expectedTotalCents: LKR(2500) })).rejects.toMatchObject({ status: 409, code: "total_mismatch", extra: { totalCents: LKR(2800), deliveryChargeCents: LKR(300) } });
    expect(await count(s.shopId)).toBe(0);
    await db.update(shops).set({ status: "suspended" }).where(eq(shops.id, s.shopId));
    await expect(send(s)).rejects.toMatchObject({ status: 403, code: "shop_not_approved" });
    expect(await db.select().from(auditLogs).where(and(eq(auditLogs.action, "order.placed"), eq(auditLogs.targetId, s.shopId)))).toHaveLength(0);
  });
  it("say which SKU is used by two suppliers", async () => {
    const s = await store();
    const [o2] = await db.insert(organizations).values({ name: "Supplier 2", status: "approved" }).returning();
    const [p2] = await db.insert(products).values({ organizationId: o2.id, name: "Lamp 2", slug: `lamp-${n}`, status: "approved" }).returning();
    await db.insert(productVariants).values({ productId: p2.id, organizationId: o2.id, sku: "lamp-1", costCents: 100, smartCents: 200 });
    await expect(send(s)).rejects.toMatchObject({ code: "ambiguous_sku" });
    expect((await send(s, { items: [{ variantId, qty: 1, unitPriceCents: LKR(2500) }] })).duplicate).toBe(false);
    await db.update(products).set({ status: "archived" }).where(eq(products.id, p2.id));
  });
});

describe("webhooks", () => {
  it("say nothing at first, then report stock, price and removal once each", async () => {
    await hooked(); const r = receiver();
    expect(await runWebhooks(db, { post: r.post })).toEqual({ sent: 0, failed: 0 });
    await db.update(inventoryBalances).set({ onHand: 7 }).where(eq(inventoryBalances.variantId, variantId));
    await db.update(productVariants).set({ smartCents: LKR(1900) }).where(eq(productVariants.id, variantId));
    await runWebhooks(db, { post: r.post }); await runWebhooks(db, { post: r.post });
    expect(r.got.map((g) => g.event).sort()).toEqual(["price.updated", "stock.updated"]);
    expect(r.got.find((g) => g.event === "stock.updated")!.data.items).toEqual([{ variantId, sku: "LAMP-1", product: "lamp", availableStock: 7, forSale: true }]);
    expect(r.got.find((g) => g.event === "price.updated")!.data.items).toEqual([{ variantId, sku: "LAMP-1", product: "lamp", companyPriceCents: LKR(1900), retailPriceCents: LKR(2600), minPriceCents: LKR(1900) }]);
    r.got.length = 0;
    await db.update(products).set({ status: "archived" }).where(eq(products.id, productId));
    await runWebhooks(db, { post: r.post });
    expect(r.got.map((g) => g.data.items)).toEqual([[{ variantId, sku: "LAMP-1", product: "lamp", availableStock: 0, forSale: false }]]);
    await db.update(products).set({ status: "approved" }).where(eq(products.id, productId));
    r.got.length = 0; await runWebhooks(db, { post: r.post });
    expect(r.got.map((g) => g.event).sort()).toEqual(["price.updated", "stock.updated"]);
  });
  it("report an order's status and waybill, even when only the database changed", async () => {
    const s = await hooked(), other = await store(), r = receiver();
    await runWebhooks(db, { post: r.post });
    const { order } = await send(s); await send(other);
    await runWebhooks(db, { post: r.post });
    expect(r.got).toHaveLength(0);
    const [o] = await db.select().from(orders).where(eq(orders.reference, order.reference));
    const [g] = await db.select().from(fulfilmentGroups).where(eq(fulfilmentGroups.orderId, o.id));
    const [c] = await db.insert(courierProviders).values({ code: `fast-${n}`, name: "Fast", trackingUrl: "https://fast.example/t?n={tracking}" }).returning();
    await db.insert(shipments).values({ orderId: o.id, groupId: g.id, providerId: c.id, trackingNumber: "W-1001", status: "in_transit", codAmountCents: LKR(2800) });
    await db.update(orders).set({ status: "in_transit" }).where(eq(orders.id, o.id));
    await Promise.all([runWebhooks(db, { post: r.post }), runWebhooks(db, { post: r.post })]);
    expect(r.got).toHaveLength(1);
    expect(r.got[0]).toMatchObject({ event: "order.updated", data: { reference: order.reference, externalId: "OX-1", status: "in_transit", parcels: [{ courier: "Fast", trackingNumber: "W-1001", trackingUrl: "https://fast.example/t?n=W-1001" }] } });
  });
  it("are signed", async () => {
    const s = await hooked(), r = receiver();
    expect(await sendTest(db, s.id, r.post)).toEqual({ ok: true });
    const h = r.headers[0], [, t, v1] = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(h["X-Gloma-Signature"])!;
    expect(v1).toBe(createHmac("sha256", HOOK).update(`${t}.${h.body}`).digest("hex"));
    expect(r.got[0].id).toBe(h["X-Gloma-Delivery"]);
  });
  it("are tried again later, then given up until staff send them again", async () => {
    const s = await hooked(), r = receiver(500);
    let now = new Date("2027-01-01T00:00:00Z");
    const run = () => runWebhooks(db, { post: r.post, now });
    await run();
    await db.update(inventoryBalances).set({ onHand: 3 }).where(eq(inventoryBalances.variantId, variantId));
    expect(await run()).toEqual({ sent: 0, failed: 1 });
    expect(await run()).toEqual({ sent: 0, failed: 0 }); // too early
    for (const wait of RETRY_AFTER) { now = new Date(now.getTime() + wait); expect((await run()).failed).toBe(1); }
    const row = async () => (await db.select().from(webhookDeliveries).where(eq(webhookDeliveries.connectionId, s.id)))[0];
    expect(await row()).toMatchObject({ attempts: 8, nextAttemptAt: null, deliveredAt: null, httpStatus: 500 });
    r.answer.status = 200;
    expect(await retryDelivery(db, (await row()).id, now)).toBe(true);
    expect(await run()).toEqual({ sent: 1, failed: 0 });
    expect(new Set(r.got.map((g) => g.id)).size).toBe(1); // the same event throughout
    expect(await retryDelivery(db, (await row()).id, now)).toBe(false);
  });
  it("stop when the key is revoked, and need a signing secret", async () => {
    const s = await hooked(), r = receiver();
    await runWebhooks(db, { post: r.post });
    await db.update(inventoryBalances).set({ onHand: 5 }).where(eq(inventoryBalances.variantId, variantId));
    await db.update(apiConnections).set({ active: false }).where(eq(apiConnections.id, s.id));
    await store({ webhookUrl: "https://store.example.com/hook" });
    expect(await runWebhooks(db, { post: r.post })).toEqual({ sent: 0, failed: 0 });
  });
  it("only go to public addresses", () => {
    for (const ip of ["10.0.0.1", "127.0.0.1", "169.254.169.254", "172.20.1.1", "192.168.1.1", "100.64.0.1", "0.0.0.0", "::1", "::ffff:10.0.0.1", "fd00::1", "fe80::1", "2002:a00:1::", "nope"]) expect(isPublicAddress(ip), ip).toBe(false);
    for (const ip of ["8.8.8.8", "172.32.0.1", "2606:4700::1111"]) expect(isPublicAddress(ip), ip).toBe(true);
    expect(webhookUrlProblem("https://store.example.com/hook")).toBeNull();
    for (const u of ["http://store.example.com", "https://10.0.0.1/x", "https://[::1]/", "https://backend/x", "https://a:b@store.example.com", "ftp://x.lk", "store"]) expect(webhookUrlProblem(u), u).not.toBeNull();
  });
});
