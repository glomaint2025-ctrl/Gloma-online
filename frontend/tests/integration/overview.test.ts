import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { testDb } from "../support/db";
import type { Db } from "@/server/db/open";
import { orders, organizations, products } from "@/server/db/schema";
import { overviewCharts, rangeOf } from "@/server/admin/overview";

let db: Db, close: () => Promise<void>, n = 0;
const now = new Date("2026-06-15T06:00:00Z"); // 11:30 in Colombo
const order = (at: string, rupees: number, status: (typeof orders.$inferInsert)["status"] = "delivered") => db.insert(orders).values({
  reference: `ST-${String(++n).padStart(8, "0")}`, channel: "marketplace", status, paymentStatus: "cod_awaiting_collection", customerName: "Kamal", customerPhone: "0771234567",
  address: "12 Temple Road", city: "Kandy", district: "Kandy", itemsCents: rupees * 100, deliveryChargeCents: 0, totalCents: rupees * 100, codAmountCents: rupees * 100,
  idempotencyKey: `ov-${n}-abcdefghijkl`, accessTokenHash: `h${n}`, placedAt: new Date(at),
});

beforeAll(async () => {
  ({ db, close } = await testDb());
  await order("2026-06-15T05:00:00Z", 1000);
  await order("2026-06-14T18:29:00Z", 500); // 23:59 on the 14th in Colombo
  await order("2026-06-14T18:30:00Z", 200, "pending_confirmation"); // 00:00 on the 15th
  await order("2026-06-15T04:00:00Z", 9000, "cancelled");
  await order("2026-06-08T18:30:00Z", 70); // first minute of the 7 days
  await order("2026-06-08T18:29:00Z", 40); // one minute too early for them
  await order("2026-06-15T03:00:00Z", 8000, "draft");
  for (const [i, name] of ["A", "B", "C", "D", "E", "F", "G", "H"].entries()) {
    const [o] = await db.insert(organizations).values({ name, status: "approved" }).returning();
    for (let k = 0; k < 8 - i; k++) await db.insert(products).values({ organizationId: o.id, name: `${name}${k}`, slug: `ov-${name}-${k}`.toLowerCase(), status: "approved" });
  }
}, 60_000);
afterAll(() => close());

describe("admin overview charts", () => {
  it("shows marked sample figures only until the first real order", async () => {
    const fresh = await testDb();
    try {
      for (const range of ["7d", "30d", "12w"] as const) {
        const c = await overviewCharts(fresh.db, range, now);
        expect(c.sample).toBe(true);
        expect([...c.placed, ...c.sales, ...c.stages].every((b) => Number.isInteger(b.v) && b.v > 0)).toBe(true);
        expect(c.stages.reduce((t, s) => t + s.v, 0)).toBe(c.orders);
        expect(c.suppliers).toEqual([]);
      }
    } finally { await fresh.close(); }
    // Orders exist, just none in this period: real zeros, not samples.
    expect(await overviewCharts(db, "7d", new Date("2027-06-15T06:00:00Z"))).toMatchObject({ sample: false, orders: 0, salesCents: 0 });
  }, 60_000);
  it("puts orders on their Sri Lanka day and leaves cancelled orders out of sales", async () => {
    const c = await overviewCharts(db, "7d", now);
    expect(c.sales.map((b) => b.v / 100)).toEqual([70, 0, 0, 0, 0, 500, 1200]);
    expect(c.placed.map((b) => b.v)).toEqual([1, 0, 0, 0, 0, 1, 3]);
    expect([c.placed[0].label, c.placed[6].label]).toEqual(["9 Jun", "15 Jun"]);
    expect(c).toMatchObject({ salesCents: 177000, orders: 5 });
  });
  it("groups statuses so every order is counted once", async () => {
    const c = await overviewCharts(db, "30d", now);
    expect(Object.fromEntries(c.stages.map((s) => [s.label, s.v]))).toMatchObject({ "To confirm": 1, Delivered: 4, "Cancelled or returned": 1 });
    expect(c.stages.reduce((t, s) => t + s.v, 0)).toBe(c.orders);
    expect(c.placed).toHaveLength(30);
  });
  it("adds days up into weeks ending today", async () => {
    const c = await overviewCharts(db, "12w", now);
    expect(c.placed.map((b) => b.v).slice(-3)).toEqual([0, 1, 5]);
    expect(c.placed[11].title).toBe("9 Jun to 15 Jun");
  });
  it("shows the biggest suppliers and folds the rest into one row", async () => {
    const { suppliers } = await overviewCharts(db, "7d", now);
    expect(suppliers.map((s) => [s.label, s.v])).toEqual([["A", 8], ["B", 7], ["C", 6], ["D", 5], ["E", 4], ["3 other suppliers", 6]]);
  });
  it("falls back to 30 days", () => {
    expect([rangeOf("7d"), rangeOf("toString"), rangeOf(undefined), rangeOf(["7d"])]).toEqual(["7d", "30d", "30d", "30d"]);
  });
});
