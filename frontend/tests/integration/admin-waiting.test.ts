import { afterAll, beforeAll, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { testDb } from "../support/db";
import type { Db } from "@/server/db/open";
import { emailOutbox, organizations, products, userRoles, users } from "@/server/db/schema";
import type { Role } from "@/server/auth/rbac";
import type { Actor } from "@/server/auth/actor";
import { grantsOf, registerSeller, verifyEmail } from "@/server/auth/service";
import { registerSupplier } from "@/server/supplier/service";
import { reviewShop } from "@/server/admin/service";
import * as catalog from "@/server/catalog/service";
import { waitingCount, waitingForReview } from "@/server/admin/alerts";

const ctx = { ip: "127.0.0.1", userAgent: "test" };
let db: Db, close: () => Promise<void>;
const staff = async (role: Role): Promise<Actor> => {
  const [u] = await db.insert(users).values({ email: `${role}@wait.test`, fullName: role, status: "active" }).returning();
  await db.insert(userRoles).values({ userId: u.id, role });
  return { userId: u.id, grants: await grantsOf(db, u.id) };
};
beforeAll(async () => { ({ db, close } = await testDb()); }, 60_000);
afterAll(() => close());

it("shows new shops, suppliers and products to staff until someone decides, whatever links are opened", async () => {
  const admin = await staff("platform_admin"), support = await staff("support_officer");
  const shop = await registerSeller(db, { fullName: "Res One", email: "res@wait.test", phone: "0771234567", password: "seller pass 1", shopName: "Wait Shop", acceptTerms: true }, ctx, { autoApprove: false, appUrl: "http://x.test" });
  if (!shop.ok) throw new Error(shop.error);
  // Opening the link in the sign-up email confirms the address only: the shop still waits.
  const [mail] = await db.select().from(emailOutbox).where(eq(emailOutbox.toAddress, "res@wait.test"));
  expect((await verifyEmail(db, /token=(\S+)/.exec(mail.bodyText)![1], ctx)).ok).toBe(true);
  const sup = await registerSupplier(db, { fullName: "Sup", email: "sup@wait.test", phone: "0771234567", password: "supplier pass 1", businessName: "Wait Traders", district: "Colombo", address: "1 Main St", acceptTerms: true }, ctx, { appUrl: "http://x.test" });
  expect((await waitingForReview(db, admin)).map((w) => w.kind).sort()).toEqual(["shop", "supplier"]);

  await db.update(organizations).set({ status: "approved" }).where(eq(organizations.id, sup.organizationId));
  const cat = (await catalog.saveCategory(db, admin, { name: "Wait", slug: "wait" }, ctx)).id;
  const photos = [1, 2, 3].map((k) => ({ storageKey: `products/w-${k}.webp`, contentType: "image/webp", width: 800, height: 800, bytes: 1000 }));
  const { id } = await catalog.addProduct(db, { userId: sup.userId, grants: await grantsOf(db, sup.userId) }, sup.organizationId, { name: "Wait shirt", description: "A shirt with a long enough description.", categoryId: cat, variants: [{ sku: "", optionLabel: "", costCents: 100000 }] }, photos, ctx);
  const list = await waitingForReview(db, admin);
  expect(list.find((w) => w.kind === "product")).toMatchObject({ id, name: "Wait shirt", from: "Wait Traders", href: `/admin/products/${id}`, cover: expect.any(String) });
  expect(list.every((w) => w.at instanceof Date)).toBe(true);
  expect(await waitingCount(db, admin.grants)).toBe(2);
  expect((await db.select().from(products).where(eq(products.id, id)))[0].status).toBe("pending_review");

  // Support staff can't review these, so they aren't shown to them.
  expect(await waitingForReview(db, support)).toEqual([]);
  expect(await waitingCount(db, support.grants)).toBe(0);

  await reviewShop(db, admin, shop.value.shopId, "approve", null, ctx);
  expect((await waitingForReview(db, admin)).map((w) => w.kind)).toEqual(["product"]);
}, 60_000);
