/**
 * Catalogue: categories (platform), supplier products with variants, photos and price history, and product review.
 *
 * Product status: draft → (submit) → pending_review → approved | rejected.
 * Editing the content of an approved product sends it back to pending_review; a rejected one returns to draft.
 * Changing a variant's cost price does not need a new review, but is always written to price_history.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import type { Db } from "../db/open";
import { categories, inventoryBalances, organizations, priceHistory, productImages, products, productVariants, userRoles, users, warehouses } from "../db/schema";
import { appUrl } from "../env";
import { notifyStaff } from "../lib/notify";
import { audit, queueEmail, type Ctx } from "../auth/service";
import { applyMovement, supplierWarehouse } from "../inventory/service";
import { BusinessError, need, needOrg, type Actor } from "../auth/actor";
import { AccessDenied, canAccessOrg, hasPermission, staffCan } from "../auth/rbac";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
const pgCode = (e: unknown) => (e as { cause?: { code?: string; constraint?: string } }).cause ?? (e as { code?: string; constraint?: string });

// ---------------------------------------------------------------- categories

export async function listCategories(db: Db, opts: { activeOnly?: boolean } = {}) {
  const q = db.select().from(categories).$dynamic();
  if (opts.activeOnly) q.where(and(eq(categories.active, true), eq(categories.pending, false)));
  return q.orderBy(asc(categories.sortOrder), asc(categories.name));
}

export async function saveCategory(db: Db, actor: Actor, input: { id?: string; name: string; slug: string; parentId?: string | null; active?: boolean; sortOrder?: number }, ctx: Ctx) {
  need(actor, "categories.manage");
  const values = { name: input.name.trim(), slug: input.slug, parentId: input.parentId || null, active: input.active ?? true, sortOrder: input.sortOrder ?? 0, updatedAt: ctx.now ?? new Date() };
  try {
    const [row] = input.id
      ? await db.update(categories).set(values).where(eq(categories.id, input.id)).returning()
      : await db.insert(categories).values(values).returning();
    if (!row) throw new BusinessError("Category not found.", "not_found");
    await audit(db, ctx, input.id ? "category.updated" : "category.created", { actor: actor.userId, targetType: "category", targetId: row.id, metadata: { slug: row.slug } });
    return row;
  } catch (e) {
    const c = pgCode(e);
    if (c.code === "23505") throw new BusinessError("Another category already uses that web address.", "slug_taken", "slug");
    if (c.code === "23514") throw new BusinessError("A category can't be its own parent.", "invalid", "parentId");
    throw e;
  }
}

/** A product may use a live category, or a category its own supplier suggested that is still waiting. */
async function categoryUsable(db: Db, organizationId: string, categoryId: string | null | undefined) {
  if (!categoryId) return;
  const [c] = /^[0-9a-f-]{36}$/.test(categoryId) ? await db.select().from(categories).where(eq(categories.id, categoryId)) : [];
  if (!c || (c.pending ? c.suggestedBy !== organizationId : !c.active)) throw new BusinessError("Choose a category from the list.", "invalid", "categoryId");
}

const PENDING_LIMIT = 10;
const catSlug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50).replace(/-+$/, "");

/**
 * A supplier suggests a category that isn't in the list. It waits for Gloma Online: only that supplier can use it
 * meanwhile, and shops don't show it. If the same name already exists, that category is given back instead.
 */
export async function suggestCategory(db: Db, actor: Actor, organizationId: string, input: { name: string; parentId?: string | null }, ctx: Ctx) {
  needOrg(actor, organizationId, "supplier.products.manage");
  const name = input.name.trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 60) throw new BusinessError("Category names need 2–60 characters.", "invalid", "name");
  if (!/[\p{L}\p{N}]/u.test(name)) throw new BusinessError("Enter a category name.", "invalid", "name");
  let parentId: string | null = null;
  if (input.parentId) {
    const [p] = /^[0-9a-f-]{36}$/.test(input.parentId) ? await db.select().from(categories).where(eq(categories.id, input.parentId)) : [];
    if (!p || !p.active || p.pending || p.parentId) throw new BusinessError("Choose a main category from the list.", "invalid", "parentId");
    parentId = p.id;
  }
  const all = await db.select().from(categories);
  const same = all.find((c) => c.name.toLowerCase() === name.toLowerCase() && (c.parentId ?? null) === parentId && (c.active || (c.pending && c.suggestedBy === organizationId)));
  if (same) return { id: same.id, name: same.name, pending: same.pending, existing: true };
  if (all.filter((c) => c.pending && c.suggestedBy === organizationId).length >= PENDING_LIMIT) {
    throw new BusinessError(`You have ${PENDING_LIMIT} categories waiting for approval. Wait for Gloma Online to look at them first.`, "too_many", "name");
  }
  const base = catSlug(name) || "category", taken = new Set(all.map((c) => c.slug));
  let slug = base;
  for (let k = 2; taken.has(slug); k++) slug = `${base.slice(0, 50)}-${k}`;
  const [row] = await db.insert(categories).values({ name, slug, parentId, active: false, pending: true, suggestedBy: organizationId, sortOrder: 100 }).returning();
  await audit(db, ctx, "category.suggested", { actor: actor.userId, targetType: "category", targetId: row.id, metadata: { name, organizationId } });
  return { id: row.id, name: row.name, pending: true, existing: false };
}

/** Staff add a category straight from a product form: live at once, web address made from the name. */
export async function quickAddCategory(db: Db, actor: Actor, input: { name: string; parentId?: string | null }, ctx: Ctx) {
  need(actor, "categories.manage");
  const name = input.name.trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 60) throw new BusinessError("Category names need 2–60 characters.", "invalid", "name");
  if (!/[\p{L}\p{N}]/u.test(name)) throw new BusinessError("Enter a category name.", "invalid", "name");
  let parentId: string | null = null;
  if (input.parentId) {
    const [p] = /^[0-9a-f-]{36}$/.test(input.parentId) ? await db.select().from(categories).where(eq(categories.id, input.parentId)) : [];
    if (!p || p.pending || p.parentId) throw new BusinessError("Choose a main category from the list.", "invalid", "parentId");
    parentId = p.id;
  }
  const all = await db.select().from(categories);
  const same = all.find((c) => c.name.toLowerCase() === name.toLowerCase() && (c.parentId ?? null) === parentId && c.active && !c.pending);
  if (same) return { id: same.id, name: same.name, existing: true };
  const base = catSlug(name) || "category", taken = new Set(all.map((c) => c.slug));
  let slug = base;
  for (let k = 2; taken.has(slug); k++) slug = `${base.slice(0, 50)}-${k}`;
  const [row] = await db.insert(categories).values({ name, slug, parentId, active: true, pending: false, sortOrder: 100 }).returning();
  await audit(db, ctx, "category.created", { actor: actor.userId, targetType: "category", targetId: row.id, metadata: { slug, from: "product_form" } });
  return { id: row.id, name: row.name, existing: false };
}

/** Staff approve a suggested category (optionally renamed), or turn it down: its products move to the main category above it. */
export async function reviewCategory(db: Db, actor: Actor, id: string, decision: "approve" | "reject", ctx: Ctx, rename?: string) {
  need(actor, "categories.manage");
  const [c] = await db.select().from(categories).where(and(eq(categories.id, id), eq(categories.pending, true)));
  if (!c) throw new BusinessError("This suggestion was already handled.", "state");
  const now = ctx.now ?? new Date();
  if (decision === "approve") {
    const name = rename?.trim() || c.name;
    if (name.length < 2 || name.length > 60) throw new BusinessError("Category names need 2–60 characters.", "invalid", "name");
    await db.update(categories).set({ name, active: true, pending: false, updatedAt: now }).where(eq(categories.id, id));
  } else {
    await db.transaction(async (tx) => {
      await tx.update(products).set({ categoryId: c.parentId, updatedAt: now }).where(eq(products.categoryId, id));
      await tx.delete(categories).where(eq(categories.id, id));
    });
  }
  await audit(db, ctx, `category.${decision === "approve" ? "approved" : "rejected"}`, { actor: actor.userId, targetType: "category", targetId: id, metadata: { name: c.name } });
}

// ---------------------------------------------------------------- products

export type VariantInput = {
  id?: string; sku: string; optionLabel: string; costCents: number; weightGrams?: number | null; active?: boolean;
  recommendedCents?: number | null; minPriceCents?: number | null;
  /** How many the supplier has, for a new option. Later changes are made in Inventory. */
  stock?: number | null;
};
export type Origin = "imported" | "local" | "branded";
export type ProductInput = {
  name: string; description: string; brand?: string | null; categoryId?: string | null; variants: VariantInput[];
  origin?: Origin | null; warranty?: string | null; returnPolicy?: string | null; dispatchDays?: number | null;
  /** What the customer pays for delivery; null = Gloma Online's standard charge. On an edit, leaving it (or dispatchDays) out keeps what is saved. */
  deliveryChargeCents?: number | null;
};

/** Public address part from a product name: lower-case words joined by dashes, plus a short unique suffix. */
export function productSlug(name: string, id: string) {
  const base = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
  return `${base || "product"}-${id.replace(/-/g, "").slice(0, 8)}`;
}

export const extras = (input: ProductInput) => ({
  origin: input.origin ?? null,
  warranty: input.warranty?.trim() || null,
  returnPolicy: input.returnPolicy?.trim() || null,
  dispatchDays: input.dispatchDays ?? null,
  deliveryChargeCents: input.deliveryChargeCents ?? null,
});
const variantPrices = (v: VariantInput) => ({ recommendedCents: v.recommendedCents ?? null, minPriceCents: v.minPriceCents ?? null });

/** Product reviewers may work on any supplier's products; a supplier only on their own. Returns whether the actor acts as staff. */
function needProducts(actor: Actor, organizationId: string): boolean {
  if (canAccessOrg(actor.grants, organizationId, "supplier.products.manage")) return false;
  if (staffCan(actor.grants, "products.review")) return true;
  throw new AccessDenied();
}

async function orgOf(db: Db | Tx, productId: string) {
  const [p] = await db.select().from(products).where(eq(products.id, productId));
  if (!p) throw new BusinessError("Product not found.", "not_found");
  return p;
}

/** An empty SKU gets a made-up one, so suppliers only type one when they have their own codes. */
export function fillSkus<T extends { sku: string }>(vs: T[]): T[] {
  const batch = randomBytes(4).toString("hex").toUpperCase();
  return vs.map((v, i) => ({ ...v, sku: v.sku.trim() || `GL-${batch}${vs.length > 1 ? `-${i + 1}` : ""}` }));
}

export function checkVariants(vs: VariantInput[]) {
  if (vs.length === 0) throw new BusinessError("Add at least one variant (SKU and price).", "no_variants", "variants");
  if (vs.length > 100) throw new BusinessError("A product can have up to 100 variants.", "too_many", "variants");
  const skus = vs.map((v) => v.sku.toUpperCase());
  if (new Set(skus).size !== skus.length) throw new BusinessError("Each variant needs its own SKU.", "duplicate_sku", "variants");
  for (const v of vs) {
    const name = v.sku.trim() || "a variant";
    if (v.recommendedCents != null && v.recommendedCents < v.costCents) throw new BusinessError(`The suggested retail price of ${name} is below your price.`, "invalid", "variants");
    if (v.minPriceCents != null && v.minPriceCents < v.costCents) throw new BusinessError(`The lowest selling price of ${name} is below your price.`, "invalid", "variants");
    if (v.minPriceCents != null && v.recommendedCents != null && v.minPriceCents > v.recommendedCents) throw new BusinessError(`The lowest selling price of ${name} is above its suggested retail price.`, "invalid", "variants");
  }
}

export function skuError(e: unknown): never {
  const c = pgCode(e);
  if (c.code === "23505" && String(c.constraint ?? (e as Error).message).includes("sku")) throw new BusinessError("One of these SKUs is already used by another of your products.", "sku_taken", "variants");
  if (c.code === "23514") throw new BusinessError("Check the variants: SKU uses letters, numbers, dot, dash or underscore; price and weight must be above zero.", "invalid", "variants");
  throw e;
}

export type NewImage = { storageKey: string; contentType: string; width: number; height: number; bytes: number; tint?: string | null };

/** Tells Gloma Online's team that a product is waiting for approval. */
async function productToApprove(db: Db, productId: string, changed = false) {
  const [p] = await db.select({ name: products.name, supplier: organizations.name }).from(products).innerJoin(organizations, eq(organizations.id, products.organizationId)).where(eq(products.id, productId));
  await notifyStaff(db, {
    template: "product_new_staff", subject: `${changed ? "Changed" : "New"} product to approve: ${p.name}`, path: `/admin/products/${productId}`,
    lines: [changed ? `${p.supplier} changed “${p.name}”. It is off sale until you check it and approve it again.` : `${p.supplier} added “${p.name}”. It is not on sale yet. Check it first, then approve it or send it back.`],
  });
}

/** Tells the supplier's owners what Gloma Online decided about their product. */
async function productDecided(db: Db, productId: string, approved: boolean, note: string | null) {
  const to = await db.select({ email: users.email, name: users.fullName, product: products.name }).from(products)
    .innerJoin(userRoles, and(eq(userRoles.organizationId, products.organizationId), eq(userRoles.role, "supplier_owner")))
    .innerJoin(users, eq(users.id, userRoles.userId)).where(eq(products.id, productId));
  for (const r of to) await queueEmail(db, {
    to: r.email, template: approved ? "product_approved_supplier" : "product_rejected_supplier", subject: approved ? `Your product is approved: ${r.product}` : `Changes needed: ${r.product}`,
    body: `Hello ${r.name},\n\n${approved ? `Gloma Online approved “${r.product}”. Resellers can see it and sell it now. Keep its stock up to date so orders can be sent.` : `“${r.product}” needs a change before it can be approved:\n${note}`}\n\nOpen it here:\n${appUrl()}/supplier/products/${productId}\n\nGloma Online`,
  });
}

/** Puts the quantities typed for new options into the supplier's warehouse. */
async function openingStock(tx: Tx, actor: Actor, organizationId: string, items: { variantId: string; stock?: number | null }[]) {
  const some = items.filter((x) => x.stock);
  if (!some.length) return;
  needOrg(actor, organizationId, "supplier.inventory.manage");
  const warehouseId = await supplierWarehouse(tx, organizationId);
  if (!warehouseId) throw new BusinessError("Your warehouse is turned off. Turn it on in Inventory, or enter 0 as the quantity.", "no_warehouse", "variants");
  for (const x of some) await applyMovement(tx, { variantId: x.variantId, warehouseId, delta: x.stock!, reason: "opening", note: "Added with the product", actorUserId: actor.userId });
}

/** What a product needs before Gloma Online can review it. */
function reviewProblems(p: { categoryId?: string | null; description: string }, images: number) {
  const problems: string[] = [];
  if (!p.categoryId) problems.push("choose a category");
  if (p.description.trim().length < 20) problems.push("write a description of at least 20 characters");
  if (images < MIN_IMAGES) problems.push(`add at least ${MIN_IMAGES} photos (it has ${images})`);
  return problems;
}

/**
 * The supplier's "Add product" page: details, photos and prices in one go, sent to Gloma Online for approval straight
 * away. A supplier who isn't approved yet keeps it as a draft, to submit later.
 */
export async function addProduct(db: Db, actor: Actor, organizationId: string, input: ProductInput, images: NewImage[], ctx: Ctx): Promise<{ id: string; sent: boolean }> {
  needOrg(actor, organizationId, "supplier.products.manage");
  if (images.length > MAX_IMAGES) throw new BusinessError(`A product can have up to ${MAX_IMAGES} photos.`, "too_many", "photos");
  const problems = reviewProblems(input, images.length);
  if (problems.length) throw new BusinessError(`Before adding: ${problems.join(", ")}.`, "incomplete");
  const labels = input.variants.map((v) => v.optionLabel.trim().toLowerCase());
  if (labels.length > 1 && (labels.some((l) => !l) || new Set(labels).size !== labels.length)) throw new BusinessError("Give each option its own name, e.g. Black or Large.", "invalid", "variants");
  const [org] = await db.select({ status: organizations.status }).from(organizations).where(eq(organizations.id, organizationId));
  const sent = org?.status === "approved";
  const id = await createProduct(db, actor, organizationId, input, ctx, { images, submit: sent });
  if (sent) {
    await audit(db, ctx, "product.submitted", { actor: actor.userId, targetType: "product", targetId: id });
    await productToApprove(db, id);
  }
  return { id, sent };
}

export async function createProduct(db: Db, actor: Actor, organizationId: string, raw: ProductInput, ctx: Ctx, opts: { images?: NewImage[]; submit?: boolean } = {}) {
  needOrg(actor, organizationId, "supplier.products.manage");
  const input = { ...raw, variants: fillSkus(raw.variants) };
  checkVariants(input.variants);
  await categoryUsable(db, organizationId, input.categoryId);
  try {
    const id = await db.transaction(async (tx) => {
      const newId = randomUUID();
      const [p] = await tx.insert(products).values({
        id: newId, slug: productSlug(input.name, newId),
        organizationId, name: input.name.trim(), description: input.description.trim(), brand: input.brand?.trim() || null,
        categoryId: input.categoryId || null, createdBy: actor.userId, ...extras(input),
        ...(opts.submit ? { status: "pending_review" as const, submittedAt: ctx.now ?? new Date() } : {}),
      }).returning({ id: products.id });
      if (opts.images?.length) await tx.insert(productImages).values(opts.images.map((img, i) => ({ productId: p.id, ...img, alt: "", sortOrder: i })));
      const opening: { variantId: string; stock?: number | null }[] = [];
      for (const v of input.variants) {
        const [row] = await tx.insert(productVariants).values({ productId: p.id, organizationId, sku: v.sku.trim(), optionLabel: v.optionLabel.trim(), costCents: v.costCents, weightGrams: v.weightGrams ?? null, ...variantPrices(v) }).returning({ id: productVariants.id });
        await tx.insert(priceHistory).values({ variantId: row.id, oldCents: null, newCents: v.costCents, changedBy: actor.userId, reason: "created" });
        opening.push({ variantId: row.id, stock: v.stock });
      }
      await openingStock(tx, actor, organizationId, opening);
      return p.id;
    });
    await audit(db, ctx, "product.created", { actor: actor.userId, targetType: "product", targetId: id, metadata: { organizationId } });
    return id;
  } catch (e) { if (e instanceof BusinessError) throw e; skuError(e); }
}

/** Saves content and variants. Removed variants are deactivated (never deleted, they may have stock and history). */
export async function updateProduct(db: Db, actor: Actor, productId: string, raw: ProductInput, ctx: Ctx) {
  const input = { ...raw, variants: fillSkus(raw.variants) };
  const current = await orgOf(db, productId);
  const asStaff = needProducts(actor, current.organizationId);
  if (current.status === "archived") throw new BusinessError("Archived products can't be edited.", "archived");
  checkVariants(input.variants.filter((v) => v.active !== false));
  if ((current.categoryId ?? null) !== (input.categoryId || null)) await categoryUsable(db, current.organizationId, input.categoryId);
  const now = ctx.now ?? new Date();
  const x = extras({
    ...input,
    dispatchDays: input.dispatchDays === undefined ? current.dispatchDays : input.dispatchDays,
    deliveryChargeCents: input.deliveryChargeCents === undefined ? current.deliveryChargeCents : input.deliveryChargeCents,
  });
  const contentChanged = current.name !== input.name.trim() || current.description !== input.description.trim()
    || (current.brand ?? "") !== (input.brand?.trim() ?? "") || (current.categoryId ?? null) !== (input.categoryId || null)
    || current.origin !== x.origin || current.warranty !== x.warranty || current.returnPolicy !== x.returnPolicy || current.dispatchDays !== x.dispatchDays || current.deliveryChargeCents !== x.deliveryChargeCents;
  try {
    const result = await db.transaction(async (tx) => {
      const existing = await tx.select().from(productVariants).where(eq(productVariants.productId, productId));
      const byId = new Map(existing.map((v) => [v.id, v]));
      let structural = false;
      let unpriced = false; // an active variant on sale without a company price that covers its cost
      const keep = new Set<string>();
      for (const v of input.variants) {
        const old = v.id ? byId.get(v.id) : undefined;
        if (v.id && !old) throw new BusinessError("A variant does not belong to this product.", "invalid", "variants");
        if (!old) {
          structural = true;
          if (v.active ?? true) unpriced = true;
          const [row] = await tx.insert(productVariants).values({ productId, organizationId: current.organizationId, sku: v.sku.trim(), optionLabel: v.optionLabel.trim(), costCents: v.costCents, weightGrams: v.weightGrams ?? null, active: v.active ?? true, ...variantPrices(v) }).returning({ id: productVariants.id });
          await tx.insert(priceHistory).values({ variantId: row.id, oldCents: null, newCents: v.costCents, changedBy: actor.userId, reason: "created" });
          await openingStock(tx, actor, current.organizationId, [{ variantId: row.id, stock: v.stock }]);
          keep.add(row.id);
          continue;
        }
        keep.add(old.id);
        if (old.sku !== v.sku.trim() || old.optionLabel !== v.optionLabel.trim() || (old.active !== (v.active ?? true))) structural = true;
        if ((v.active ?? true) && (old.smartCents === null || v.costCents > old.smartCents)) unpriced = true;
        // Raising the supplier price above the company price would sell at a loss: Gloma Online prices it again.
        if (old.smartCents !== null && v.costCents > old.smartCents && (v.active ?? true)) structural = true;
        // Once Gloma Online has priced a variant, its retail price is Gloma Online's: the supplier's suggestion no longer changes it.
        const prices = old.smartCents !== null ? { minPriceCents: v.minPriceCents ?? null } : variantPrices(v);
        await tx.update(productVariants).set({ sku: v.sku.trim(), optionLabel: v.optionLabel.trim(), costCents: v.costCents, weightGrams: v.weightGrams ?? null, active: v.active ?? true, ...prices, updatedAt: now }).where(eq(productVariants.id, old.id));
        if (old.costCents !== v.costCents) await tx.insert(priceHistory).values({ variantId: old.id, oldCents: old.costCents, newCents: v.costCents, changedBy: actor.userId, reason: "edited" });
      }
      for (const old of existing) if (!keep.has(old.id) && old.active) {
        structural = true;
        await tx.update(productVariants).set({ active: false, updatedAt: now }).where(eq(productVariants.id, old.id));
      }
      // Staff edits don't need Gloma Online's own review; only a variant that still has to be priced does.
      const needsReview = asStaff ? current.status === "approved" && unpriced : contentChanged || structural;
      const status = !needsReview ? current.status : current.status === "approved" ? "pending_review" : current.status === "rejected" ? "draft" : current.status;
      await tx.update(products).set({
        name: input.name.trim(), description: input.description.trim(), brand: input.brand?.trim() || null, categoryId: input.categoryId || null,
        ...x, status, updatedAt: now, ...(status === "pending_review" && current.status === "approved" ? { submittedAt: now } : {}),
      }).where(eq(products.id, productId));
      return { status, reReview: status !== current.status };
    });
    await audit(db, ctx, "product.updated", { actor: actor.userId, targetType: "product", targetId: productId, metadata: { status: result.status } });
    if (!asStaff && result.reReview && result.status === "pending_review") await productToApprove(db, productId, true);
    return result;
  } catch (e) { if (e instanceof BusinessError) throw e; skuError(e); }
}

export async function submitProduct(db: Db, actor: Actor, productId: string, ctx: Ctx) {
  const p = await orgOf(db, productId);
  needOrg(actor, p.organizationId, "supplier.products.manage");
  const [org] = await db.select({ status: organizations.status }).from(organizations).where(eq(organizations.id, p.organizationId));
  if (org.status !== "approved") throw new BusinessError("Your supplier account must be approved before products can be submitted.", "supplier_not_approved");
  const [v] = await db.select({ n: sql<number>`count(*)::int` }).from(productVariants).where(and(eq(productVariants.productId, productId), eq(productVariants.active, true)));
  const [img] = await db.select({ n: sql<number>`count(*)::int` }).from(productImages).where(eq(productImages.productId, productId));
  const problems = reviewProblems(p, img.n);
  if (!v.n) problems.push("add an active variant");
  if (problems.length) throw new BusinessError(`Before submitting: ${problems.join(", ")}.`, "incomplete");
  const now = ctx.now ?? new Date();
  const [row] = await db.update(products).set({ status: "pending_review", submittedAt: now, reviewNote: null, updatedAt: now })
    .where(and(eq(products.id, productId), inArray(products.status, ["draft", "rejected"]))).returning({ id: products.id });
  if (!row) throw new BusinessError("This product is already submitted or approved.", "state");
  await audit(db, ctx, "product.submitted", { actor: actor.userId, targetType: "product", targetId: productId });
  await productToApprove(db, productId);
}

export type VariantPriceInput = { variantId: string; smartCents: number | null; retailCents?: number | null; originalCents?: number | null };

/** Checks admin prices against the active variants: each needs a company price at or above the supplier price. */
async function checkPrices(db: Db | Tx, productId: string, prices: VariantPriceInput[]) {
  const vs = await db.select().from(productVariants).where(and(eq(productVariants.productId, productId), eq(productVariants.active, true)));
  if (!vs.length) throw new BusinessError("This product has no active variant to price.", "invalid", "prices");
  const by = new Map(prices.map((x) => [x.variantId, x]));
  return vs.map((v) => {
    const name = v.optionLabel || v.sku;
    const x = by.get(v.id);
    if (!x || x.smartCents === null || !Number.isSafeInteger(x.smartCents) || x.smartCents <= 0) throw new BusinessError(`Enter the company price for ${name}.`, "price_required", "prices");
    if (x.smartCents < v.costCents) throw new BusinessError(`The company price for ${name} is below the supplier's price (${(v.costCents / 100).toLocaleString("en-LK")}).`, "below_cost", "prices");
    if (x.retailCents != null && x.retailCents < x.smartCents) throw new BusinessError(`The retail price for ${name} is below its company price.`, "invalid", "prices");
    if (x.retailCents != null && v.minPriceCents != null && x.retailCents < v.minPriceCents) throw new BusinessError(`The retail price for ${name} is below the supplier's lowest allowed price.`, "invalid", "prices");
    const retailCents = x.retailCents === undefined ? v.recommendedCents : x.retailCents;
    const was = x.originalCents === undefined ? v.originalCents : x.originalCents;
    const originalCents = was === retailCents ? null : was; // the same price twice means no discount
    if (originalCents != null && (retailCents == null || originalCents <= retailCents)) throw new BusinessError(`The original price for ${name} is lower than its retail price. Type the old, higher price, or leave it empty.`, "invalid", "prices");
    return { v, smartCents: x.smartCents, retailCents, originalCents };
  });
}

/**
 * Approve (with Gloma Online's price for every active variant: what resellers pay, and the retail price on smarttime.lk)
 * or send back with a note. A product is only listed once it is approved with its prices.
 */
export async function reviewProduct(db: Db, actor: Actor, productId: string, decision: "approve" | "reject", note: string | null, ctx: Ctx, prices: VariantPriceInput[] = []) {
  need(actor, "products.review");
  const reason = note?.trim() || null;
  if (decision === "reject" && !reason) throw new BusinessError("Say what needs to change; the supplier will see it.", "reason_required", "note");
  const now = ctx.now ?? new Date();
  if (decision === "approve") {
    const [c] = await db.select({ name: categories.name, pending: categories.pending }).from(products).innerJoin(categories, eq(categories.id, products.categoryId)).where(eq(products.id, productId));
    if (c?.pending) throw new BusinessError(`This product uses “${c.name}”, a category the supplier suggested. Approve that category in Categories first.`, "category_pending");
  }
  const set = await db.transaction(async (tx) => {
    const priced = decision === "approve" ? await checkPrices(tx, productId, prices) : [];
    const [row] = await tx.update(products).set({ status: decision === "approve" ? "approved" : "rejected", reviewNote: reason, reviewedBy: actor.userId, reviewedAt: now, updatedAt: now })
      .where(and(eq(products.id, productId), eq(products.status, "pending_review"))).returning({ id: products.id });
    if (!row) throw new BusinessError("This product is no longer waiting for review. Reload the page.", "state");
    for (const x of priced) await tx.update(productVariants).set({ smartCents: x.smartCents, recommendedCents: x.retailCents, originalCents: x.originalCents, updatedAt: now }).where(eq(productVariants.id, x.v.id));
    return priced.map((x) => ({ sku: x.v.sku, smartCents: x.smartCents, retailCents: x.retailCents, originalCents: x.originalCents }));
  });
  await audit(db, ctx, `product.${decision === "approve" ? "approved" : "rejected"}`, { actor: actor.userId, targetType: "product", targetId: productId, metadata: { note: reason, ...(set.length ? { prices: set } : {}) } });
  await productDecided(db, productId, decision === "approve", reason);
}

/** Changes Gloma Online's prices of an approved product. Takes effect at once; placed orders keep their prices. */
export async function setProductPrices(db: Db, actor: Actor, productId: string, prices: VariantPriceInput[], ctx: Ctx) {
  need(actor, "products.review");
  const now = ctx.now ?? new Date();
  const set = await db.transaction(async (tx) => {
    const [p] = await tx.select({ status: products.status }).from(products).where(eq(products.id, productId)).for("update");
    if (p?.status !== "approved") throw new BusinessError("Prices are set when the product is approved.", "state");
    const priced = await checkPrices(tx, productId, prices);
    for (const x of priced) await tx.update(productVariants).set({ smartCents: x.smartCents, recommendedCents: x.retailCents, originalCents: x.originalCents, updatedAt: now }).where(eq(productVariants.id, x.v.id));
    return priced.map((x) => ({ sku: x.v.sku, smartCents: x.smartCents, retailCents: x.retailCents, originalCents: x.originalCents }));
  });
  await audit(db, ctx, "product.prices_set", { actor: actor.userId, targetType: "product", targetId: productId, metadata: { prices: set } });
}

export async function archiveProduct(db: Db, actor: Actor, productId: string, ctx: Ctx) {
  const p = await orgOf(db, productId);
  needProducts(actor, p.organizationId);
  await db.update(products).set({ status: "archived", updatedAt: ctx.now ?? new Date() }).where(eq(products.id, productId));
  await audit(db, ctx, "product.archived", { actor: actor.userId, targetType: "product", targetId: productId });
}

// ---------------------------------------------------------------- images

export const MAX_IMAGES = 10;
/** Photos a product needs before it can be sent for review: shoppers want to see it from more than one side. */
export const MIN_IMAGES = 3;

export async function addProductImage(db: Db, actor: Actor, productId: string, img: { storageKey: string; contentType: string; width: number; height: number; bytes: number; alt?: string; tint?: string | null }, ctx: Ctx) {
  const p = await orgOf(db, productId);
  const asStaff = needProducts(actor, p.organizationId);
  const [c] = await db.select({ n: sql<number>`count(*)::int`, max: sql<number>`coalesce(max(${productImages.sortOrder}), -1)::int` }).from(productImages).where(eq(productImages.productId, productId));
  if (c.n >= MAX_IMAGES) throw new BusinessError(`A product can have up to ${MAX_IMAGES} photos.`, "too_many");
  const [row] = await db.insert(productImages).values({ productId, ...img, alt: img.alt ?? "", sortOrder: c.max + 1 }).returning();
  // New photos change what customers see: approved products go back to review.
  if (p.status === "approved" && !asStaff) await db.update(products).set({ status: "pending_review", submittedAt: ctx.now ?? new Date() }).where(eq(products.id, productId));
  await audit(db, ctx, "product.image_added", { actor: actor.userId, targetType: "product", targetId: productId });
  return row;
}

export async function removeProductImage(db: Db, actor: Actor, imageId: string, ctx: Ctx) {
  const [img] = await db.select().from(productImages).where(eq(productImages.id, imageId));
  if (!img) throw new BusinessError("Photo not found.", "not_found");
  const p = await orgOf(db, img.productId);
  if (needProducts(actor, p.organizationId) && p.status === "approved") {
    const [c] = await db.select({ n: sql<number>`count(*)::int` }).from(productImages).where(eq(productImages.productId, p.id));
    if (c.n <= 1) throw new BusinessError("A product on sale needs at least one photo. Add another one first.", "last_photo");
  }
  await db.delete(productImages).where(eq(productImages.id, imageId));
  await audit(db, ctx, "product.image_removed", { actor: actor.userId, targetType: "product", targetId: img.productId });
  return img;
}

export async function makeCover(db: Db, actor: Actor, imageId: string) {
  const [img] = await db.select().from(productImages).where(eq(productImages.id, imageId));
  if (!img) throw new BusinessError("Photo not found.", "not_found");
  const p = await orgOf(db, img.productId);
  needProducts(actor, p.organizationId);
  const [m] = await db.select({ min: sql<number>`min(${productImages.sortOrder})::int` }).from(productImages).where(eq(productImages.productId, img.productId));
  await db.update(productImages).set({ sortOrder: m.min - 1 }).where(eq(productImages.id, imageId));
}

/** Who may see a product photo: anyone once approved; otherwise the supplier and product reviewers. */
export async function imageFor(db: Db, actor: Actor | null, imageId: string) {
  const [row] = await db.select({ img: productImages, status: products.status, organizationId: products.organizationId })
    .from(productImages).innerJoin(products, eq(products.id, productImages.productId)).where(eq(productImages.id, imageId));
  if (!row) return null;
  if (row.status === "approved") return { ...row.img, isPublic: true };
  if (actor && (hasPermission(actor.grants, "products.review") || actor.grants.some((g) => g.organizationId === row.organizationId))) return { ...row.img, isPublic: false };
  return null;
}

// ---------------------------------------------------------------- reads

export async function listOrgProducts(db: Db, actor: Actor, organizationId: string) {
  needOrg(actor, organizationId, "supplier.access");
  // "products"."id" in full: in a query on one table Drizzle writes just "id", which these subqueries read as their own.
  const rows = await db.select({
    p: products,
    variants: sql<number>`(select count(*)::int from ${productVariants} v where v.product_id = "products"."id" and v.active)`,
    minCost: sql<number | null>`(select min(v.cost_cents)::bigint from ${productVariants} v where v.product_id = "products"."id" and v.active)`,
    cover: sql<string | null>`(select i.id from ${productImages} i where i.product_id = "products"."id" order by i.sort_order limit 1)`,
    stock: sql<number>`(select coalesce(sum(b.on_hand - b.reserved), 0)::int from ${inventoryBalances} b join ${warehouses} w on w.id = b.warehouse_id and w.active join ${productVariants} v on v.id = b.variant_id and v.active where v.product_id = "products"."id")`,
  }).from(products).where(and(eq(products.organizationId, organizationId), ne(products.status, "archived"))).orderBy(desc(products.updatedAt));
  return rows.map((r) => ({ ...r.p, variantCount: r.variants, minCost: r.minCost === null ? null : Number(r.minCost), coverImageId: r.cover, stock: Math.max(0, r.stock) }));
}

export async function getProduct(db: Db, actor: Actor, productId: string) {
  const [p] = await db.select().from(products).where(eq(products.id, productId));
  if (!p) return null;
  if (!hasPermission(actor.grants, "products.review")) needOrg(actor, p.organizationId, "supplier.access");
  const [variants, images, [org], history] = await Promise.all([
    db.select().from(productVariants).where(eq(productVariants.productId, productId)).orderBy(asc(productVariants.createdAt)),
    db.select().from(productImages).where(eq(productImages.productId, productId)).orderBy(asc(productImages.sortOrder)),
    db.select({ id: organizations.id, name: organizations.name, status: organizations.status }).from(organizations).where(eq(organizations.id, p.organizationId)),
    db.select({ h: priceHistory, sku: productVariants.sku }).from(priceHistory).innerJoin(productVariants, eq(productVariants.id, priceHistory.variantId))
      .where(eq(productVariants.productId, productId)).orderBy(desc(priceHistory.id)).limit(50),
  ]);
  return { product: p, variants, images, org, history: history.map((r) => ({ ...r.h, sku: r.sku })) };
}

/**
 * Admin > Products: products in one status with photo, prices and free stock, and how many there are in each status.
 * With `organizationId`, only that supplier's; "all" is every status but archived.
 */
export async function adminProducts(db: Db, actor: Actor, status: "pending_review" | "approved" | "rejected" | "all" = "approved", organizationId?: string) {
  need(actor, "products.review");
  const mine = organizationId ? eq(products.organizationId, organizationId) : undefined;
  const [rows, counts] = await Promise.all([
    db.select({ id: products.id, name: products.name, brand: products.brand, status: products.status, submittedAt: products.submittedAt, updatedAt: products.updatedAt, supplier: organizations.name, category: categories.name })
      .from(products).innerJoin(organizations, eq(organizations.id, products.organizationId)).leftJoin(categories, eq(categories.id, products.categoryId))
      .where(and(status === "all" ? ne(products.status, "archived") : eq(products.status, status), mine)).orderBy(status === "pending_review" ? asc(products.submittedAt) : desc(products.updatedAt), asc(products.name)).limit(500),
    db.select({ status: products.status, n: sql<number>`count(*)::int` }).from(products).where(mine).groupBy(products.status),
  ]);
  const ids = rows.map((r) => r.id);
  const [variants, images] = ids.length ? await Promise.all([
    db.select({
      productId: productVariants.productId, sku: productVariants.sku, costCents: productVariants.costCents, smartCents: productVariants.smartCents, recommendedCents: productVariants.recommendedCents,
      stock: sql<number>`coalesce(sum(${inventoryBalances.onHand} - ${inventoryBalances.reserved}) filter (where ${warehouses.active}), 0)::int`,
    }).from(productVariants).leftJoin(inventoryBalances, eq(inventoryBalances.variantId, productVariants.id)).leftJoin(warehouses, eq(warehouses.id, inventoryBalances.warehouseId))
      .where(and(inArray(productVariants.productId, ids), eq(productVariants.active, true))).groupBy(productVariants.id),
    db.selectDistinctOn([productImages.productId], { productId: productImages.productId, id: productImages.id, width: productImages.width, height: productImages.height, tint: productImages.tint })
      .from(productImages).where(inArray(productImages.productId, ids)).orderBy(productImages.productId, asc(productImages.sortOrder), asc(productImages.createdAt)),
  ]) : [[], []];
  const covers = new Map(images.map(({ productId, ...i }) => [productId, i]));
  const byProduct = Map.groupBy(variants, (v) => v.productId);
  return {
    counts: Object.fromEntries(counts.map((c) => [c.status, c.n])) as Partial<Record<(typeof products.$inferSelect)["status"], number>>,
    items: rows.map((r) => {
      const vs = byProduct.get(r.id) ?? [];
      // Prices shown are those of the cheapest option, by company price or, before one is set, by supplier price.
      const v = vs.reduce<(typeof vs)[number] | null>((x, y) => (!x || (y.smartCents ?? y.costCents) < (x.smartCents ?? x.costCents) ? y : x), null);
      return {
        ...r, cover: covers.get(r.id) ?? null, skus: vs.map((x) => x.sku), options: vs.length, stock: vs.reduce((n, x) => n + x.stock, 0),
        costCents: v?.costCents ?? null, companyCents: v?.smartCents ?? null, retailCents: v?.recommendedCents ?? null,
      };
    }),
  };
}
