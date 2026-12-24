"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "../db/client";
import { requestCtx } from "../auth/session";
import { attempt, currentActor } from "../auth/guard";
import { fieldErrors } from "../auth/validation";
import type { FormState } from "../auth/actions";
import { BusinessError } from "../auth/actor";
import { parseLkr } from "../lib/money";
import { newKey, processProductImage, storage, UploadError } from "../lib/files";
import { hasPermission } from "../auth/rbac";
import * as svc from "./service";
import { addProductAsStaff, type StaffVariantInput } from "./staff";
import { importProductsCsv, MAX_IMPORT_BYTES } from "./import";

const variantSchema = z.object({
  id: z.string().uuid().optional(),
  sku: z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/, "SKUs use letters, numbers, dot, dash or underscore.").or(z.literal("")),
  optionLabel: z.string().trim().max(80).default(""),
  cost: z.string(),
  weightGrams: z.string().trim().optional().default(""),
  recommended: z.string().trim().optional().default(""),
  minPrice: z.string().trim().optional().default(""),
  stock: z.string().trim().max(12).optional().default(""),
  active: z.boolean().optional().default(true),
});
const productSchema = z.object({
  name: z.string().trim().min(3, "Name needs at least 3 characters.").max(160),
  description: z.string().trim().max(5000),
  brand: z.string().trim().max(80).optional().default(""),
  categoryId: z.string().uuid("Choose a category.").or(z.literal("")),
  origin: z.enum(["imported", "local", "branded"]).or(z.literal("")),
  warranty: z.string().trim().max(200),
  returnPolicy: z.string().trim().max(1000),
  deliveryCharge: z.string().trim().max(20).optional(),
  variants: z.array(variantSchema).min(1, "Add at least one variant.").max(100),
});

/** Photos, edits and archiving are shared by suppliers (their own products) and product reviewers (any product); the service checks which. */
async function productActor() {
  const actor = await currentActor();
  return hasPermission(actor.grants, "products.review") ? actor : currentActor("supplier.products.manage");
}
function refresh(id: string) {
  revalidatePath(`/supplier/products/${id}`);
  revalidatePath(`/admin/products/${id}`);
  revalidatePath("/shop");
}

/** Delivery charge typed on a product: empty = Gloma Online's standard charge, 0 = free, not on the form = keep. */
function deliveryLkr(raw: string | undefined) {
  if (raw === undefined) return undefined;
  if (!raw) return null;
  const c = parseLkr(raw);
  if (c === null || c > 10_000_000) throw new BusinessError("Enter the delivery charge in rupees, e.g. 350, or 0 for free delivery.", "invalid", "deliveryCharge");
  return c;
}

const sentence = (at: string, m: string) => (at ? at + m : m[0].toUpperCase() + m.slice(1));

/** Optional rupee amount: empty = not set. */
function optionalLkr(raw: string, label: string, at: string) {
  if (!raw) return null;
  const c = parseLkr(raw);
  if (!c) throw new BusinessError(sentence(at, `${label} must be an amount above zero, or left empty.`), "invalid", "variants");
  return c;
}

/** `quantities`: the supplier's own form, where every new option says how many they have. */
function parseProduct(fd: FormData, quantities: boolean): svc.ProductInput {
  let variants: unknown;
  try { variants = JSON.parse(String(fd.get("variants") ?? "[]")); } catch { variants = []; }
  const s = (k: string) => String(fd.get(k) ?? "");
  const p = productSchema.safeParse({
    name: fd.get("name"), description: s("description"), brand: s("brand"), categoryId: s("categoryId"),
    origin: s("origin"), warranty: s("warranty"), returnPolicy: s("returnPolicy"), deliveryCharge: fd.get("deliveryCharge") ?? undefined, variants,
  });
  if (!p.success) {
    const f = fieldErrors(p.error);
    const first = Object.entries(f)[0];
    throw new BusinessError(first[1], "invalid", first[0]);
  }
  return {
    name: p.data.name, description: p.data.description, brand: p.data.brand, categoryId: p.data.categoryId || null,
    origin: p.data.origin || null, warranty: p.data.warranty || null, returnPolicy: p.data.returnPolicy || null,
    deliveryChargeCents: deliveryLkr(p.data.deliveryCharge),
    variants: p.data.variants.map((v, i) => {
      const at = p.data.variants.length > 1 ? `Option ${i + 1}: ` : "";
      const cost = parseLkr(v.cost);
      if (!cost) throw new BusinessError(sentence(at, `enter a price above zero, e.g. 1250 or 1250.50.`), "invalid", "variants");
      const w = v.weightGrams ? Number(v.weightGrams) : null;
      if (w !== null && (!Number.isInteger(w) || w <= 0)) throw new BusinessError(sentence(at, `weight is a whole number of grams.`), "invalid", "variants");
      const stock = quantities && !v.id ? Number(v.stock || NaN) : null;
      if (stock !== null && (!Number.isInteger(stock) || stock < 0 || stock > 1_000_000)) throw new BusinessError(sentence(at, `enter how many you have, as a whole number. Enter 0 if you have none yet.`), "invalid", "variants");
      return {
        stock, id: v.id, sku: v.sku, optionLabel: v.optionLabel, costCents: cost, weightGrams: w, active: v.active,
        recommendedCents: optionalLkr(v.recommended, "suggested retail price", at), minPriceCents: optionalLkr(v.minPrice, "lowest selling price", at),
      };
    }),
  };
}

/** Stores the photos, then runs `save` with them. If anything fails, the photos are taken away again. */
async function withPhotos<T>(files: File[], save: (images: svc.NewImage[]) => Promise<T>): Promise<T> {
  const images: svc.NewImage[] = [];
  try {
    for (const f of files) {
      let img;
      try { img = await processProductImage(Buffer.from(await f.arrayBuffer())); }
      catch (e) { if (e instanceof UploadError) throw new BusinessError(`${f.name}: ${e.message}`, "invalid", "photos"); throw e; }
      const key = newKey("products", "webp");
      await storage.put(key, img.data);
      images.push({ storageKey: key, contentType: img.contentType, width: img.width, height: img.height, bytes: img.data.length, tint: img.tint });
    }
    return await save(images);
  } catch (e) {
    await Promise.allSettled(images.map((i) => storage.remove(i.storageKey)));
    throw e;
  }
}
const photosIn = (fd: FormData) => {
  const files = fd.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > svc.MAX_IMAGES) throw new BusinessError(`A product can have up to ${svc.MAX_IMAGES} photos.`, "invalid", "photos");
  return files;
};

/** Supplier > Add product: details, photos and prices together, sent to Gloma Online for approval. */
export async function createProductAction(_: FormState, fd: FormData): Promise<FormState> {
  let made: { id: string; sent: boolean } | undefined;
  const r = await attempt(async () => {
    const actor = await currentActor("supplier.products.manage");
    const files = photosIn(fd);
    // Checked from the top of the page down, so the first message is about the first thing to fix.
    if (String(fd.get("name") ?? "").trim().length < 3) throw new BusinessError("Name needs at least 3 characters.", "invalid", "name");
    if (!fd.get("categoryId")) throw new BusinessError("Choose a category.", "invalid", "categoryId");
    if (String(fd.get("description") ?? "").trim().length < 20) throw new BusinessError("Write a description of at least 20 characters.", "invalid", "description");
    if (files.length < svc.MIN_IMAGES) throw new BusinessError(`Add at least ${svc.MIN_IMAGES} photos.`, "invalid", "photos");
    const input = parseProduct(fd, true);
    const db = await getDb(), ctx = await requestCtx();
    made = await withPhotos(files, (images) => svc.addProduct(db, actor, String(fd.get("organizationId")), input, images, ctx));
  });
  if (r.error || !made) return r;
  revalidatePath("/supplier/products");
  revalidatePath("/admin/products");
  redirect(`/supplier/products/${made.id}?added=${made.sent ? "sent" : "saved"}`);
}

export async function updateProductAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    const actor = await productActor();
    const id = String(fd.get("productId"));
    const staff = hasPermission(actor.grants, "products.review");
    const res = await svc.updateProduct(await getDb(), actor, id, parseProduct(fd, !staff), await requestCtx());
    refresh(id);
    return { done: true, error: undefined, code: !res?.reReview ? "saved" : staff ? "Saved. The product is off sale until you approve it with a company price for every option." : "re_review" };
  });
}

export async function uploadProductImagesAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    const actor = await productActor();
    const id = String(fd.get("productId"));
    const files = fd.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
    if (!files.length) throw new BusinessError("Choose one or more photos.");
    const db = await getDb(), ctx = await requestCtx();
    const problems: string[] = [];
    for (const f of files.slice(0, svc.MAX_IMAGES)) {
      try {
        const img = await processProductImage(Buffer.from(await f.arrayBuffer()));
        const key = newKey("products", "webp");
        await storage.put(key, img.data);
        try { await svc.addProductImage(db, actor, id, { storageKey: key, contentType: img.contentType, width: img.width, height: img.height, bytes: img.data.length, tint: img.tint }, ctx); }
        catch (e) { await storage.remove(key); throw e; }
      } catch (e) {
        if (e instanceof UploadError || e instanceof BusinessError) problems.push(`${f.name}: ${e.message}`);
        else throw e;
      }
    }
    refresh(id);
    return problems.length ? { error: problems.join(" ") } : { done: true };
  });
}

export async function removeProductImageAction(fd: FormData) {
  let productId = "";
  await attempt(async () => {
    const img = await svc.removeProductImage(await getDb(), await productActor(), String(fd.get("imageId")), await requestCtx());
    productId = img.productId;
    await storage.remove(img.storageKey);
  });
  if (productId) refresh(productId);
}

export async function setCoverAction(fd: FormData) {
  await attempt(async () => svc.makeCover(await getDb(), await productActor(), String(fd.get("imageId"))));
  refresh(String(fd.get("productId")));
}

export async function submitProductAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    const id = String(fd.get("productId"));
    await svc.submitProduct(await getDb(), await currentActor("supplier.products.manage"), id, await requestCtx());
    revalidatePath(`/supplier/products/${id}`);
  });
}

export async function archiveProductAction(fd: FormData) {
  let staff = false;
  const r = await attempt(async () => {
    const actor = await productActor();
    staff = hasPermission(actor.grants, "products.review");
    await svc.archiveProduct(await getDb(), actor, String(fd.get("productId")), await requestCtx());
  });
  if (!r.error) redirect(staff ? "/admin/products?status=approved" : "/supplier/products?archived=1");
}

const staffVariant = z.object({
  sku: variantSchema.shape.sku, optionLabel: z.string().trim().max(80).default(""),
  cost: z.string(), company: z.string(), retail: z.string(), original: z.string().optional().default(""),
  weightGrams: z.string().trim().optional().default(""), stock: z.string().trim().optional().default(""),
});

/** Admin > Products > Add product: details, photos, prices and opening stock in one go. The product is on sale straight away. */
export async function staffAddProductAction(_: FormState, fd: FormData): Promise<FormState> {
  let id: string | undefined;
  const r = await attempt(async () => {
    const actor = await currentActor("products.review");
    const s = (k: string) => String(fd.get(k) ?? "");
    let raw: unknown;
    try { raw = JSON.parse(s("variants") || "[]"); } catch { raw = []; }
    const vs = z.array(staffVariant).min(1).max(100).safeParse(raw);
    if (!vs.success) throw new BusinessError("Check the options: SKUs use letters, numbers, dot, dash or underscore.", "invalid", "variants");
    const base = productSchema.omit({ variants: true }).safeParse({
      name: s("name"), description: s("description"), brand: s("brand"), categoryId: s("categoryId"), origin: s("origin"),
      warranty: s("warranty"), returnPolicy: s("returnPolicy"), deliveryCharge: s("deliveryCharge"),
    });
    if (!base.success) {
      const [field, message] = Object.entries(fieldErrors(base.error))[0];
      throw new BusinessError(message, "invalid", field);
    }
    const b = base.data;
    const deliveryChargeCents = deliveryLkr(b.deliveryCharge);
    const variants: StaffVariantInput[] = vs.data.map((v, i) => {
      const at = vs.data.length > 1 ? `Option ${i + 1}: ` : "";
      const bad = (m: string): never => { throw new BusinessError(at + m, "invalid", "variants"); };
      const price = (x: string, label: string) => parseLkr(x) || bad(`enter the ${label} in rupees, e.g. 1250.`);
      const whole = (x: string, label: string) => { const n = Number(x); return /^\d{1,7}$/.test(x) && n <= 1_000_000 ? n : bad(`${label} is a whole number.`); };
      return {
        sku: v.sku, optionLabel: v.optionLabel, costCents: price(v.cost, "supplier price"), smartCents: price(v.company, "company price"), retailCents: price(v.retail, "retail price"),
        originalCents: v.original.trim() ? price(v.original, "original price") : null,
        weightGrams: v.weightGrams ? whole(v.weightGrams, "weight (grams)") || null : null, stock: v.stock ? whole(v.stock, "stock") : 0,
      };
    });
    const files = photosIn(fd);
    if (!files.length) throw new BusinessError("Add at least one photo.", "invalid", "photos");
    const db = await getDb(), ctx = await requestCtx();
    id = await withPhotos(files, (images) => addProductAsStaff(db, actor, {
      supplier: s("supplier"), stockAt: s("stockAt") === "supplier" ? "supplier" : "gloma", images, variants,
      name: b.name, description: b.description, brand: b.brand, categoryId: b.categoryId || null, origin: b.origin || null,
      warranty: b.warranty, returnPolicy: b.returnPolicy, deliveryChargeCents,
    }, ctx));
  });
  if (r.error || !id) return r;
  revalidatePath("/admin/products");
  revalidatePath("/admin/catalogue");
  revalidatePath("/shop");
  redirect(`/admin/products/${id}?added=1`);
}

/** Prices typed per variant on the admin review page: smart_<variantId> (required), retail_<variantId> and original_<variantId> (optional). */
function pricesFrom(fd: FormData): svc.VariantPriceInput[] {
  const out: svc.VariantPriceInput[] = [];
  for (const [k, raw] of fd.entries()) {
    const m = /^smart_([0-9a-f-]{36})$/.exec(k);
    if (!m) continue;
    const smart = String(raw).trim();
    const retail = String(fd.get(`retail_${m[1]}`) ?? "").trim();
    const smartCents = parseLkr(smart);
    if (smart && smartCents === null) throw new BusinessError("Enter prices in rupees, e.g. 4,300.", "invalid", "prices");
    const retailCents = retail ? parseLkr(retail) : null;
    if (retail && retailCents === null) throw new BusinessError("Enter prices in rupees, e.g. 5,450.", "invalid", "prices");
    const original = String(fd.get(`original_${m[1]}`) ?? "").trim();
    const originalCents = original ? parseLkr(original) : null;
    if (original && originalCents === null) throw new BusinessError("Enter prices in rupees, e.g. 6,500.", "invalid", "prices");
    out.push({ variantId: m[1], smartCents, retailCents, originalCents });
  }
  return out;
}

export async function reviewProductAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    const id = String(fd.get("productId"));
    const approve = fd.get("decision") === "approve";
    await svc.reviewProduct(await getDb(), await currentActor("products.review"), id, approve ? "approve" : "reject", String(fd.get("note") ?? ""), await requestCtx(), approve ? pricesFrom(fd) : []);
    revalidatePath(`/admin/products/${id}`);
    revalidatePath("/admin/products");
    revalidatePath("/shop");
  });
}

export async function setProductPricesAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    const id = String(fd.get("productId"));
    await svc.setProductPrices(await getDb(), await currentActor("products.review"), id, pricesFrom(fd), await requestCtx());
    revalidatePath(`/admin/products/${id}`);
    revalidatePath("/shop");
  });
}

export async function importCsvAction(_: FormState, fd: FormData): Promise<FormState & { importErrors?: { row: number; message: string }[]; summary?: string }> {
  let result: Awaited<ReturnType<typeof importProductsCsv>> | undefined;
  const r = await attempt(async () => {
    const actor = await currentActor("supplier.products.manage");
    const file = fd.get("file");
    if (!(file instanceof File) || file.size === 0) throw new BusinessError("Choose a CSV file.", "invalid", "file");
    if (file.size > MAX_IMPORT_BYTES) throw new BusinessError("The file is larger than 2 MB.", "invalid", "file");
    const text = new TextDecoder("utf-8", { fatal: false }).decode(await file.arrayBuffer());
    result = await importProductsCsv(await getDb(), actor, String(fd.get("organizationId")), text, await requestCtx());
  });
  if (r.error || !result) return r;
  if (!result.ok) return { error: `Nothing was imported. Fix the ${result.errors.length === 1 ? "problem" : "problems"} below and upload the file again.`, importErrors: result.errors };
  revalidatePath("/supplier/products");
  return { done: true, summary: `Imported ${result.products} product${result.products === 1 ? "" : "s"} with ${result.variants} variant${result.variants === 1 ? "" : "s"} as drafts${result.stockRows ? `, and opening stock for ${result.stockRows}` : ""}. Add photos, then submit each product for review.` };
}

/** Categories page. A new category gets its web address from its name; editing one keeps the address, so shared links go on working. */
export async function saveCategoryAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    const actor = await currentActor("categories.manage"), db = await getDb(), ctx = await requestCtx();
    const id = String(fd.get("id") ?? ""), name = String(fd.get("name") ?? "").trim(), parentId = String(fd.get("parentId") ?? "") || null;
    if (name.length < 2 || name.length > 60) throw new BusinessError("Category names need 2–60 characters.", "invalid", "name");
    if (!id) {
      const r = await svc.quickAddCategory(db, actor, { name, parentId }, ctx);
      if (r.existing) throw new BusinessError(`“${r.name}” is already there.`, "exists", "name");
    } else {
      const all = await svc.listCategories(db), now = all.find((c) => c.id === id);
      if (!now) throw new BusinessError("Category not found.", "not_found");
      if (parentId && !all.some((c) => c.id === parentId && !c.parentId && !c.pending)) throw new BusinessError("Choose a main category from the list.", "invalid", "parentId");
      if (parentId && all.some((c) => c.parentId === id)) throw new BusinessError("This one has sub categories, so it has to stay a main category.", "invalid", "parentId");
      await svc.saveCategory(db, actor, { id, name, slug: now.slug, sortOrder: now.sortOrder, parentId, active: fd.get("shown") === "on" }, ctx);
    }
    revalidatePath("/admin/categories");
  });
}

/** Staff add a live category from the product form. */
export async function quickAddCategoryAction(name: string, parentId: string): Promise<{ id?: string; name?: string; existing?: boolean; error?: string }> {
  try {
    const r = await svc.quickAddCategory(await getDb(), await currentActor("categories.manage"), { name: String(name ?? "").slice(0, 80), parentId: String(parentId ?? "") || null }, await requestCtx());
    revalidatePath("/admin/categories");
    return r;
  } catch (e) {
    if (e instanceof BusinessError) return { error: e.message };
    return { error: "That didn't work. Try again." };
  }
}

/** Categories page: several sub categories at once, typed with commas between them. */
export async function addSubCategoriesAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    const actor = await currentActor("categories.manage"), db = await getDb(), ctx = await requestCtx();
    const parentId = String(fd.get("parentId") ?? "");
    const names = [...new Set(String(fd.get("names") ?? "").split(/[,\n]/).map((x) => x.trim()).filter(Boolean))];
    if (!parentId || !names.length) throw new BusinessError("Type at least one sub category.", "invalid", "names");
    if (names.length > 30) throw new BusinessError("Add up to 30 at a time.", "invalid", "names");
    if (names.some((x) => x.length < 2 || x.length > 60)) throw new BusinessError("Category names need 2–60 characters.", "invalid", "names");
    for (const name of names) await svc.quickAddCategory(db, actor, { name, parentId }, ctx);
    revalidatePath("/admin/categories");
  });
}

export async function reviewCategoryAction(_: FormState, fd: FormData): Promise<FormState> {
  return attempt(async () => {
    const decision = fd.get("decision") === "approve" ? "approve" : "reject";
    await svc.reviewCategory(await getDb(), await currentActor("categories.manage"), String(fd.get("id") ?? ""), decision, await requestCtx(), String(fd.get("name") ?? ""));
    revalidatePath("/admin/categories");
    return { done: true, code: decision };
  });
}
