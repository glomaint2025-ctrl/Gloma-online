import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { testDb } from "../support/db";
import type { Db } from "@/server/db/open";
import { emailOutbox, organizations, productImages, products, userRoles, users, warehouses } from "@/server/db/schema";
import type { Role } from "@/server/auth/rbac";
import type { Actor } from "@/server/auth/actor";
import { grantsOf } from "@/server/auth/service";
import * as supplier from "@/server/supplier/service";
import * as catalog from "@/server/catalog/service";
import * as inventory from "@/server/inventory/service";
import * as svc from "@/server/orders/service";
import { encryptionKey, supportEmail } from "@/server/env";

const ctx = { ip: "127.0.0.1", userAgent: "test" };
const LKR = (n: number) => n * 100;
const photo = (k: number) => ({ storageKey: `products/m-${k}.webp`, contentType: "image/webp", width: 800, height: 800, bytes: 1000 });
const photos = [1, 2, 3].map(photo);
const customer = { customerName: "Kamal Perera", customerPhone: "0771234567", customerPhone2: null, address: "12 Temple Road", city: "Kandy", district: "Kandy", postalCode: null, deliveryInstructions: null };
let db: Db, close: () => Promise<void>, admin: Actor, owner: Actor, org: string, cat: string;
let n = 0;
const key = () => `mail-test-key-${String(++n).padStart(6, "0")}`;
const mails = (template: string) => db.select().from(emailOutbox).where(eq(emailOutbox.template, template));
const input = (name: string, x: Partial<catalog.ProductInput> = {}): catalog.ProductInput => ({
  name, description: `${name}, with a description that is long enough.`, categoryId: cat, variants: [{ sku: "", optionLabel: "", costCents: LKR(1000) }], ...x,
});
const approve = async (id: string) => {
  const p = await catalog.getProduct(db, admin, id);
  await catalog.reviewProduct(db, admin, id, "approve", null, ctx, p!.variants.map((v) => ({ variantId: v.id, smartCents: LKR(1200), retailCents: LKR(1500) })));
  const [w] = await db.select().from(warehouses).where(eq(warehouses.organizationId, org));
  await inventory.adjustStock(db, owner, { variantId: p!.variants[0].id, warehouseId: w.id, delta: 20, reason: "opening" }, ctx);
  return p!.variants[0].id;
};

beforeAll(async () => {
  ({ db, close } = await testDb());
  const [u] = await db.insert(users).values({ email: "admin@mail.test", fullName: "Admin", status: "active" }).returning();
  await db.insert(userRoles).values({ userId: u.id, role: "platform_admin" as Role });
  admin = { userId: u.id, grants: await grantsOf(db, u.id) };
  const r = await supplier.registerSupplier(db, { fullName: "Sup Owner", email: "sup@mail.test", phone: "0771234567", password: "supplier pass 1", businessName: "Mail Traders", district: "Colombo", address: "1 Main St", acceptTerms: true }, ctx, { appUrl: "http://localhost:3000" });
  org = r.organizationId;
  owner = { userId: r.userId, grants: await grantsOf(db, r.userId) };
  cat = (await catalog.saveCategory(db, admin, { name: "Bottles", slug: "bottles" }, ctx)).id;
  await svc.setDeliverySettings(db, admin, { costCents: LKR(350), chargeCents: LKR(400) }, ctx);
}, 60_000);
afterAll(() => close());

describe("a supplier's Add product page", () => {
  it("keeps the product as a draft while the supplier isn't approved", async () => {
    const r = await catalog.addProduct(db, owner, org, input("Early bottle"), photos, ctx);
    expect(r.sent).toBe(false);
    expect((await db.select().from(products).where(eq(products.id, r.id)))[0].status).toBe("draft");
    expect(await mails("product_new_staff")).toHaveLength(0);
    await db.update(organizations).set({ status: "approved" }).where(eq(organizations.id, org));
    await inventory.saveWarehouse(db, owner, org, { code: "MAIN", name: "Main" }, ctx);
  });
  it("approves when the original price is the same as the retail price: that is no discount", async () => {
    const { id } = await catalog.addProduct(db, owner, org, input("Same price shirt"), photos, ctx);
    const v = (await catalog.getProduct(db, admin, id))!.variants[0];
    const at = (originalCents: number) => catalog.reviewProduct(db, admin, id, "approve", null, ctx, [{ variantId: v.id, smartCents: LKR(1200), retailCents: LKR(1500), originalCents }]);
    await expect(at(LKR(1400))).rejects.toThrow(/lower than its retail price/);
    await at(LKR(1500));
    const p = (await catalog.getProduct(db, admin, id))!;
    expect(p.product.status).toBe("approved");
    expect(p.variants[0].originalCents).toBeNull();
    await db.delete(emailOutbox);
  });
  it("asks for the sub category when the main one has any, and only staff can add categories", async () => {
    const main = (await catalog.saveCategory(db, admin, { name: "Clothes", slug: "clothes" }, ctx)).id;
    const inMain = await catalog.addProduct(db, owner, org, input("Main only shirt", { categoryId: main }), photos, ctx); // nothing inside yet
    const sub = await catalog.quickAddCategory(db, admin, { name: "Shirts", parentId: main }, ctx);
    await expect(catalog.addProduct(db, owner, org, input("No sub shirt", { categoryId: main }), photos, ctx)).rejects.toMatchObject({ field: "categoryId" });
    await expect(catalog.addProduct(db, owner, org, input("Sub shirt", { categoryId: sub.id }), photos, ctx)).resolves.toMatchObject({ sent: true });
    // A product already in the main category can still be edited without moving it.
    const v = (await catalog.getProduct(db, owner, inMain.id))!.variants[0];
    await catalog.updateProduct(db, owner, inMain.id, input("Main only shirt", { categoryId: main, variants: [{ id: v.id, sku: v.sku, optionLabel: "", costCents: v.costCents }] }), ctx);
    await expect(catalog.quickAddCategory(db, owner, { name: "Trousers", parentId: main }, ctx)).rejects.toThrow();
    await db.delete(emailOutbox);
  });
  it("puts the quantity of each option into the supplier's warehouse", async () => {
    const stockOf = async (id: string) => (await catalog.listOrgProducts(db, owner, org)).find((p) => p.id === id)!.stock;
    const { id } = await catalog.addProduct(db, owner, org, input("Stock shirt", { variants: [
      { sku: "", optionLabel: "Black", costCents: LKR(900), stock: 12 }, { sku: "", optionLabel: "Red", costCents: LKR(900), stock: 0 }] }), photos, ctx);
    expect(await stockOf(id)).toBe(12);
    // Editing: only options that are new bring stock with them.
    const p = (await catalog.getProduct(db, owner, id))!;
    const rows = p.variants.map((v) => ({ id: v.id, sku: v.sku, optionLabel: v.optionLabel, costCents: v.costCents, stock: 99 }));
    await catalog.updateProduct(db, owner, id, input("Stock shirt", { variants: [...rows, { sku: "", optionLabel: "Blue", costCents: LKR(900), stock: 5 }] }), ctx);
    expect(await stockOf(id)).toBe(17);
    await db.update(warehouses).set({ active: false }).where(eq(warehouses.organizationId, org));
    await expect(catalog.addProduct(db, owner, org, input("No store shirt"), photos, ctx)).resolves.toMatchObject({ sent: true });
    await db.delete(products).where(eq(products.name, "No store shirt"));
    await db.delete(emailOutbox);
    await db.update(warehouses).set({ active: true }).where(eq(warehouses.organizationId, org));
  });
  it("saves photos, makes the SKU and sends it for approval, with an email to the team", async () => {
    const { id, sent } = await catalog.addProduct(db, owner, org, input("Steel bottle", { deliveryChargeCents: LKR(600) }), photos, ctx);
    expect(sent).toBe(true);
    const p = (await catalog.getProduct(db, owner, id))!;
    expect(p.product).toMatchObject({ status: "pending_review", deliveryChargeCents: LKR(600) });
    expect(p.variants[0].sku).toMatch(/^GL-[0-9A-F]{8}$/);
    expect(await db.select().from(productImages).where(eq(productImages.productId, id))).toHaveLength(3);
    const [m] = await mails("product_new_staff");
    expect(m.toAddress).toBe(supportEmail());
    expect(m.bodyText).toContain(`/admin/products/${id}`);
  });
  it("needs three photos, a category and names for several options", async () => {
    await expect(catalog.addProduct(db, owner, org, input("Few photos"), photos.slice(1), ctx)).rejects.toThrow(/3 photos/);
    await expect(catalog.addProduct(db, owner, org, input("No category", { categoryId: null }), photos, ctx)).rejects.toThrow(/category/);
    const two = [{ sku: "", optionLabel: "Red", costCents: 100 }, { sku: "", optionLabel: "", costCents: 100 }];
    await expect(catalog.addProduct(db, owner, org, input("Two options", { variants: two }), photos, ctx)).rejects.toThrow(/own name/);
  });
  it("tells the supplier when it is approved or needs changes", async () => {
    const a = await catalog.addProduct(db, owner, org, input("Good one"), photos, ctx), b = await catalog.addProduct(db, owner, org, input("Bad one"), photos, ctx);
    await approve(a.id);
    await catalog.reviewProduct(db, admin, b.id, "reject", "Blurry photos", ctx);
    expect((await mails("product_approved_supplier")).map((m) => m.toAddress)).toEqual(["sup@mail.test"]);
    expect((await mails("product_rejected_supplier"))[0].bodyText).toContain("Blurry photos");
  });
  it("keeps the saved dispatch time and delivery charge when an edit doesn't send them", async () => {
    const { id } = await catalog.addProduct(db, owner, org, input("Kept", { dispatchDays: 3, deliveryChargeCents: 0 }), photos, ctx);
    await approve(id);
    const v = (await catalog.getProduct(db, owner, id))!.variants[0];
    const same = input("Kept", { variants: [{ id: v.id, sku: v.sku, optionLabel: "", costCents: LKR(1000) }] });
    expect((await catalog.updateProduct(db, owner, id, same, ctx))!.reReview).toBe(false);
    expect((await catalog.getProduct(db, owner, id))!.product).toMatchObject({ dispatchDays: 3, deliveryChargeCents: 0 });
    // A new charge changes what customers pay, so it is checked again.
    expect((await catalog.updateProduct(db, owner, id, { ...same, deliveryChargeCents: LKR(900) }, ctx))!.reReview).toBe(true);
    expect((await mails("product_new_staff")).some((m) => m.subject.startsWith("Changed"))).toBe(true);
  });
});

describe("orders", () => {
  let dear: string, plain: string;
  const place = (ids: string[], x: { customerEmail?: string; shownDeliveryCents?: number } = {}) => svc.placeCheckout(db, {
    lines: ids.map((variantId) => ({ shop: null, variantId, qty: 1 })), customer: { ...customer, customerEmail: x.customerEmail ?? null },
    idempotencyKey: key(), direct: true, shownDeliveryCents: x.shownDeliveryCents,
  }, encryptionKey(), ctx);
  const total = async (id: string) => (await svc.adminOrder(db, admin, id)).order;

  beforeAll(async () => {
    dear = await approve((await catalog.addProduct(db, owner, org, input("Heavy pot", { deliveryChargeCents: LKR(750) }), photos, ctx)).id);
    plain = await approve((await catalog.addProduct(db, owner, org, input("Small cup"), photos, ctx)).id);
  });
  it("charge the highest delivery charge in the order, once", async () => {
    expect((await total((await place([plain])).orderIds[0])).deliveryChargeCents).toBe(LKR(400));
    const both = await total((await place([plain, dear], { shownDeliveryCents: LKR(750) })).orderIds[0]);
    expect(both).toMatchObject({ deliveryChargeCents: LKR(750), totalCents: LKR(3750), codAmountCents: LKR(3750) });
  });
  it("are refused when the customer was shown another delivery charge", async () => {
    await expect(place([dear], { shownDeliveryCents: LKR(400) })).rejects.toBeInstanceOf(svc.CartChanged);
  });
  it("email the team at once, and the supplier and customer only after approval", async () => {
    const r = await place([dear], { customerEmail: "kamal@cust.test" });
    expect((await mails("order_new_staff")).some((m) => m.subject.includes(r.references[0]) && m.toAddress === supportEmail())).toBe(true);
    expect(await mails("order_confirmed_customer")).toHaveLength(0);
    expect(await mails("order_new_supplier")).toHaveLength(0);
    await svc.confirmOrder(db, admin, r.orderIds[0], ctx);
    expect((await mails("order_new_supplier")).map((m) => m.toAddress)).toEqual(["sup@mail.test"]);
    const [m] = await db.select().from(emailOutbox).where(and(eq(emailOutbox.template, "order_confirmed_customer"), eq(emailOutbox.toAddress, "kamal@cust.test")));
    expect(m.bodyText).toContain(`/orders/${r.key}`);
    expect(m.bodyText).toContain("12 Temple Road");
    expect(m.bodyText).toContain("750");
    expect(m.bodyText).not.toContain("Mail Traders"); // customers never learn who supplies a product
  });
  it("send no customer email when none was given", async () => {
    const before = (await mails("order_confirmed_customer")).length;
    await svc.confirmOrder(db, admin, (await place([plain])).orderIds[0], ctx);
    expect(await mails("order_confirmed_customer")).toHaveLength(before);
  });
});
