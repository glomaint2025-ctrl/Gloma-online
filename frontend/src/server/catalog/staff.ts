/**
 * Products added by Gloma Online staff (Admin > Products > Add product).
 * Staff choose whose product it is: an approved supplier, or Gloma Online itself for goods it bought in. The product is
 * created approved, with its prices, photos and opening stock, all or nothing: there is nobody else to review it.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { and, asc, eq, ne } from "drizzle-orm";
import type { Db } from "../db/open";
import { organizations, platformSettings, priceHistory, productImages, products, productVariants, warehouses } from "../db/schema";
import { audit, type Ctx } from "../auth/service";
import { BusinessError, need, type Actor } from "../auth/actor";
import { applyMovement } from "../inventory/service";
import { smarttimeWarehouse } from "../warehouse/service";
import { checkVariants, extras, MAX_IMAGES, productSlug, skuError, type ProductInput } from "./service";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** Form value for "Gloma Online's own product". */
export const OWN_STOCK = "own";
const OWN_ORG_KEY = "catalog.own_organization_id";
const UUID = /^[0-9a-f-]{36}$/;

export type StaffVariantInput = {
  sku: string; optionLabel: string; costCents: number; smartCents: number; retailCents: number; originalCents?: number | null;
  weightGrams?: number | null; stock: number;
};
export type StaffProductInput = Omit<ProductInput, "variants"> & {
  supplier: string; // an organisation id, or OWN_STOCK
  stockAt: "gloma" | "supplier";
  variants: StaffVariantInput[];
  images: { storageKey: string; contentType: string; width: number; height: number; bytes: number; tint?: string | null }[];
};

async function ownOrgId(db: Db | Tx) {
  const [s] = await db.select({ value: platformSettings.value }).from(platformSettings).where(eq(platformSettings.key, OWN_ORG_KEY));
  return typeof s?.value === "string" ? s.value : null;
}

/** The record that holds Gloma Online's own products, made the first time it is needed. It has no login. */
async function ownOrg(tx: Tx, actor: Actor, now: Date) {
  const known = await ownOrgId(tx);
  if (known) return known;
  const id = randomUUID();
  // The settings row is the lock: a second request waits here, then uses the first one's organisation.
  const [mine] = await tx.insert(platformSettings).values({ key: OWN_ORG_KEY, value: id, updatedBy: actor.userId, updatedAt: now }).onConflictDoNothing().returning({ key: platformSettings.key });
  if (!mine) return (await ownOrgId(tx))!;
  await tx.insert(organizations).values({ id, name: "Gloma Online", district: "Colombo", status: "approved", reviewedBy: actor.userId, reviewedAt: now });
  return id;
}

/** Approved suppliers staff can add a product for (Gloma Online's own record is offered separately). */
export async function supplierChoices(db: Db, actor: Actor) {
  need(actor, "products.review");
  const own = await ownOrgId(db);
  return db.select({ id: organizations.id, name: organizations.name }).from(organizations)
    .where(and(eq(organizations.status, "approved"), own ? ne(organizations.id, own) : undefined)).orderBy(asc(organizations.name));
}

/** The supplier's first active warehouse, or a new "Main store" when they have none. */
async function supplierWarehouse(tx: Tx, organizationId: string) {
  const [w] = await tx.select({ id: warehouses.id }).from(warehouses).where(and(eq(warehouses.organizationId, organizationId), eq(warehouses.active, true))).orderBy(asc(warehouses.createdAt)).limit(1);
  if (w) return w.id;
  const [made] = await tx.insert(warehouses).values({ organizationId, code: "MAIN", name: "Main store" }).onConflictDoNothing().returning({ id: warehouses.id });
  if (!made) throw new BusinessError("This supplier's warehouse is turned off. Put the stock in Gloma Online's warehouse, or leave it empty.", "no_warehouse", "stockAt");
  return made.id;
}

function check(input: StaffProductInput) {
  if (!input.categoryId) throw new BusinessError("Choose a category.", "invalid", "categoryId");
  if (input.description.trim().length < 20) throw new BusinessError("Write a description of at least 20 characters.", "invalid", "description");
  if (!input.images.length) throw new BusinessError("Add at least one photo.", "invalid", "photos");
  if (input.images.length > MAX_IMAGES) throw new BusinessError(`A product can have up to ${MAX_IMAGES} photos.`, "too_many", "photos");
  const many = input.variants.length > 1;
  const labels = input.variants.map((v) => v.optionLabel.trim().toLowerCase());
  if (many && (labels.some((l) => !l) || new Set(labels).size !== labels.length)) throw new BusinessError("Give each option its own name, e.g. Black or Large.", "invalid", "variants");
  for (const v of input.variants) {
    const of = many ? ` for ${v.optionLabel.trim()}` : "";
    const fail = (m: string): never => { throw new BusinessError(m, "invalid", "variants"); };
    if (v.smartCents < v.costCents) fail(`The company price${of} is below the ${input.supplier === OWN_STOCK ? "buying cost" : "supplier price"}.`);
    if (v.retailCents < v.smartCents) fail(`The retail price${of} is below the company price, so resellers would lose money.`);
    if (v.originalCents != null && v.originalCents <= v.retailCents) fail(`The original price${of} must be above the retail price (it is shown struck through).`);
    if (!Number.isInteger(v.stock) || v.stock < 0) fail(`The stock${of} is a whole number.`);
  }
}

export async function addProductAsStaff(db: Db, actor: Actor, input: StaffProductInput, ctx: Ctx): Promise<string> {
  need(actor, "products.review");
  const hasStock = input.variants.some((v) => v.stock > 0);
  const own = input.supplier === OWN_STOCK;
  const atGloma = own || input.stockAt === "gloma";
  if (hasStock && atGloma) need(actor, "orders.support"); // the same permission as counting stock in the catalogue
  check(input);
  // An empty SKU gets a made-up one, so staff only type one when they have it.
  const batch = randomBytes(4).toString("hex").toUpperCase();
  const variants = input.variants.map((v, i) => ({ ...v, sku: v.sku.trim() || `GL-${batch}${input.variants.length > 1 ? `-${i + 1}` : ""}` }));
  checkVariants(variants.map((v) => ({ sku: v.sku, optionLabel: v.optionLabel, costCents: v.costCents })));
  const now = ctx.now ?? new Date();
  const id = randomUUID();
  try {
    const organizationId = await db.transaction(async (tx) => {
      let orgId: string;
      if (own) orgId = await ownOrg(tx, actor, now);
      else {
        const [org] = UUID.test(input.supplier) ? await tx.select({ id: organizations.id, status: organizations.status }).from(organizations).where(eq(organizations.id, input.supplier)) : [];
        if (org?.status !== "approved") throw new BusinessError("Choose an approved supplier.", "invalid", "supplier");
        orgId = org.id;
      }
      await tx.insert(products).values({
        id, slug: productSlug(input.name, id), organizationId: orgId, name: input.name.trim(), description: input.description.trim(), brand: input.brand?.trim() || null,
        categoryId: input.categoryId, createdBy: actor.userId, ...extras({ ...input, variants: [] }),
        status: "approved", submittedAt: now, reviewedAt: now, reviewedBy: actor.userId,
      });
      await tx.insert(productImages).values(input.images.map((img, i) => ({ productId: id, ...img, alt: "", sortOrder: i })));
      const warehouseId = !hasStock ? null : atGloma ? (await smarttimeWarehouse(tx)).id : await supplierWarehouse(tx, orgId);
      for (const v of variants) {
        const [row] = await tx.insert(productVariants).values({
          productId: id, organizationId: orgId, sku: v.sku, optionLabel: v.optionLabel.trim(), costCents: v.costCents, weightGrams: v.weightGrams ?? null,
          smartCents: v.smartCents, recommendedCents: v.retailCents, originalCents: v.originalCents ?? null,
        }).returning({ id: productVariants.id });
        await tx.insert(priceHistory).values({ variantId: row.id, oldCents: null, newCents: v.costCents, changedBy: actor.userId, reason: "created" });
        if (warehouseId && v.stock > 0) await applyMovement(tx, { variantId: row.id, warehouseId, delta: v.stock, reason: "opening", note: "Added with the product by Gloma Online", actorUserId: actor.userId });
      }
      return orgId;
    });
    await audit(db, ctx, "product.added_by_staff", {
      actor: actor.userId, targetType: "product", targetId: id,
      metadata: { organizationId, stockAt: hasStock ? (atGloma ? "gloma" : "supplier") : null, variants: variants.map((v) => ({ sku: v.sku, costCents: v.costCents, smartCents: v.smartCents, retailCents: v.retailCents, stock: v.stock })) },
    });
    return id;
  } catch (e) { if (e instanceof BusinessError) throw e; return skuError(e); }
}
