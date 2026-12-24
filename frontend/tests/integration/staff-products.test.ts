import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { testDb } from "../support/db";
import type { Db } from "@/server/db/open";
import { auditLogs, inventoryBalances, organizations, products, userRoles, users, warehouses } from "@/server/db/schema";
import { grantsOf, type Ctx } from "@/server/auth/service";
import { AccessDenied, type Role } from "@/server/auth/rbac";
import type { Actor } from "@/server/auth/actor";
import * as catalog from "@/server/catalog/service";
import { addProductAsStaff, OWN_STOCK, supplierChoices, type StaffProductInput } from "@/server/catalog/staff";
import { loadSellable } from "@/server/marketplace/service";

let db: Db, close: () => Promise<void>;
const ctx: Ctx = { ip: "10.9.0.9", userAgent: "vitest" };
let admin: Actor, finance: Actor, supA: Actor, supB: Actor, orgA: string, orgB: string, orgWaiting: string, cat: string;
let n = 0;

async function person(email: string, role: Role, organizationId: string | null = null): Promise<Actor> {
  const [u] = await db.insert(users).values({ email, fullName: role, status: "active" }).returning();
  await db.insert(userRoles).values({ userId: u.id, role, organizationId });
  return { userId: u.id, grants: await grantsOf(db, u.id) };
}
const input = (over: Partial<StaffProductInput> = {}): StaffProductInput => ({
  supplier: OWN_STOCK, stockAt: "gloma", name: "Desk fan", description: "A quiet desk fan with three speeds.", categoryId: cat,
  images: [{ storageKey: `products/s${++n}.webp`, contentType: "image/webp", width: 800, height: 800, bytes: 10 }],
  variants: [{ sku: "", optionLabel: "", costCents: 100000, smartCents: 130000, retailCents: 180000, stock: 7 }], ...over,
});
const stockIn = async (productId: string) => db.select({ onHand: inventoryBalances.onHand, org: warehouses.organizationId }).from(inventoryBalances)
  .innerJoin(warehouses, eq(warehouses.id, inventoryBalances.warehouseId)).where(sql`${inventoryBalances.variantId} in (select id from product_variants where product_id = ${productId})`);
const status = async (id: string) => (await db.select({ s: products.status }).from(products).where(eq(products.id, id)))[0].s;
const count = async () => (await db.select({ n: sql<number>`count(*)::int` }).from(products))[0].n;

beforeAll(async () => {
  ({ db, close } = await testDb());
  const org = async (name: string, s: "approved" | "under_review") => (await db.insert(organizations).values({ name, status: s }).returning())[0].id;
  [orgA, orgB, orgWaiting] = [await org("Supplier A", "approved"), await org("Supplier B", "approved"), await org("Waiting", "under_review")];
  admin = await person("a@sp.test", "platform_admin");
  finance = await person("f@sp.test", "finance_officer");
  supA = await person("sa@sp.test", "supplier_owner", orgA);
  supB = await person("sb@sp.test", "supplier_owner", orgB);
  cat = (await catalog.saveCategory(db, admin, { name: "Home", slug: "home" }, ctx)).id;
}, 60_000);
afterAll(() => close());

describe("products added by staff", () => {
  it("puts Gloma Online's own product on sale at once, with stock in its warehouse", async () => {
    const id = await addProductAsStaff(db, admin, input(), ctx);
    const [p] = await loadSellable(db, { productIds: [id] });
    expect(p).toMatchObject({ name: "Desk fan", supplierName: "Gloma Online" });
    expect(p.variants[0]).toMatchObject({ smartCents: 130000, recommendedCents: 180000, stock: 7 });
    expect(p.variants[0].sku).toMatch(/^GL-[0-9A-F]{8}$/);
    expect(await stockIn(id)).toEqual([{ onHand: 7, org: null }]);
    const log = await db.select().from(auditLogs).where(eq(auditLogs.targetId, id));
    expect(log.map((l) => l.action)).toContain("product.added_by_staff");
  });

  it("uses one Gloma Online record for all of them, and leaves it out of the supplier list", async () => {
    await addProductAsStaff(db, admin, input(), ctx);
    expect(await db.select().from(organizations).where(eq(organizations.name, "Gloma Online"))).toHaveLength(1);
    expect((await supplierChoices(db, admin)).map((s) => s.name)).toEqual(["Supplier A", "Supplier B"]);
  });

  it("adds a product for a supplier, with stock at the supplier", async () => {
    const id = await addProductAsStaff(db, admin, input({ supplier: orgA, stockAt: "supplier" }), ctx);
    expect(await stockIn(id)).toEqual([{ onHand: 7, org: orgA }]);
    expect((await catalog.listOrgProducts(db, supA, orgA)).map((p) => p.id)).toContain(id);
  });

  it("refuses everyone else, unapproved suppliers and bad prices, and saves nothing", async () => {
    const before = await count();
    for (const who of [supA, finance]) await expect(addProductAsStaff(db, who, input(), ctx)).rejects.toThrow(AccessDenied);
    await expect(addProductAsStaff(db, admin, input({ supplier: orgWaiting }), ctx)).rejects.toThrow("approved supplier");
    await expect(addProductAsStaff(db, admin, input({ images: [] }), ctx)).rejects.toThrow("photo");
    const v = input().variants[0];
    await expect(addProductAsStaff(db, admin, input({ variants: [{ ...v, smartCents: 90000 }] }), ctx)).rejects.toThrow("below the buying cost");
    await expect(addProductAsStaff(db, admin, input({ variants: [{ ...v, retailCents: 120000 }] }), ctx)).rejects.toThrow("below the company price");
    await expect(addProductAsStaff(db, admin, input({ variants: [v, v] }), ctx)).rejects.toThrow("own name");
    await addProductAsStaff(db, admin, input({ supplier: orgB, variants: [{ ...v, sku: "FAN-1" }] }), ctx);
    await expect(addProductAsStaff(db, admin, input({ supplier: orgB, variants: [{ ...v, sku: "FAN-1" }] }), ctx)).rejects.toThrow("SKU");
    expect(await count()).toBe(before + 1);
  });

  it("lets staff edit without a new review, except a new option that has no price yet", async () => {
    const id = await addProductAsStaff(db, admin, input({ supplier: orgA, stockAt: "supplier" }), ctx);
    const v = (await catalog.getProduct(db, admin, id))!.variants[0];
    const same = { id: v.id, sku: v.sku, optionLabel: "", costCents: v.costCents };
    const edit = { name: "Desk fan 2", description: "A quiet desk fan with four speeds.", categoryId: cat };
    await catalog.updateProduct(db, admin, id, { ...edit, variants: [same] }, ctx);
    expect(await status(id)).toBe("approved");
    const img = await catalog.addProductImage(db, admin, id, { storageKey: "products/extra.webp", contentType: "image/webp", width: 800, height: 800, bytes: 10 }, ctx);
    expect(await status(id)).toBe("approved");
    await catalog.removeProductImage(db, admin, img.id, ctx);
    const [last] = (await catalog.getProduct(db, admin, id))!.images;
    await expect(catalog.removeProductImage(db, admin, last.id, ctx)).rejects.toThrow("at least one photo");
    await catalog.updateProduct(db, admin, id, { ...edit, variants: [same, { sku: "NEW-1", optionLabel: "Red", costCents: 100000 }] }, ctx);
    expect(await status(id)).toBe("pending_review");
  });

  it("still sends a supplier's own edit to review, and keeps other suppliers out", async () => {
    const id = await addProductAsStaff(db, admin, input({ supplier: orgA, stockAt: "supplier" }), ctx);
    const v = (await catalog.getProduct(db, admin, id))!.variants[0];
    const edit = { name: "Changed", description: "A quiet desk fan with four speeds.", categoryId: cat, variants: [{ id: v.id, sku: v.sku, optionLabel: "", costCents: v.costCents }] };
    for (const who of [supB, finance]) {
      await expect(catalog.updateProduct(db, who, id, edit, ctx)).rejects.toThrow(AccessDenied);
      await expect(catalog.archiveProduct(db, who, id, ctx)).rejects.toThrow(AccessDenied);
    }
    await catalog.updateProduct(db, supA, id, edit, ctx);
    expect(await status(id)).toBe("pending_review");
  });
  it("lists products by status with cover, prices, stock and counts", async () => {
    const id = await addProductAsStaff(db, admin, input({ name: "Listed fan", variants: [
      { sku: "LF-1", optionLabel: "Big", costCents: 200000, smartCents: 230000, retailCents: 300000, stock: 4 },
      { sku: "LF-2", optionLabel: "Small", costCents: 100000, smartCents: 130000, retailCents: 180000, stock: 7 },
    ] }), ctx);
    const { items, counts } = await catalog.adminProducts(db, admin);
    expect(items.find((p) => p.id === id)).toMatchObject({ supplier: "Gloma Online", category: "Home", options: 2, stock: 11, costCents: 100000, companyCents: 130000, retailCents: 180000, cover: { width: 800 } });
    expect(counts.approved).toBe(items.length);
    expect((await catalog.adminProducts(db, admin, "pending_review")).items.some((p) => p.id === id)).toBe(false);
    await expect(catalog.adminProducts(db, supA)).rejects.toThrow(AccessDenied);
    // One supplier's page: only theirs, in every status but archived.
    const [{ org }] = await db.select({ org: products.organizationId }).from(products).where(eq(products.id, id));
    const theirs = (await catalog.adminProducts(db, admin, "all", org)).items.map((p) => p.id);
    const expected = (await db.select().from(products).where(eq(products.organizationId, org))).filter((p) => p.status !== "archived").map((p) => p.id);
    expect(theirs.sort()).toEqual(expected.sort());
    expect((await catalog.adminProducts(db, admin, "all", "00000000-0000-4000-8000-0000000000ff")).items).toEqual([]);
  });
});
