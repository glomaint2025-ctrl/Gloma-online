/**
 * Supplier organisations: registration, verification documents, submission and admin review.
 * Status flow: pending_verification → (documents + submit) → under_review → approved | rejected;
 *              rejected → (fix + submit) → under_review; approved ⇄ suspended.
 */
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "../db/open";
import { organizations, supplierDocuments, userRoles, users } from "../db/schema";
import { audit, issueToken, normalizeEmail, normalizePhone, queueEmail, rateLimit, signupBank, type Ctx } from "../auth/service";
import { bankAccounts } from "../db/schema/finance";
import type { SupplierDetails } from "../auth/validation";
import { appUrl } from "../env";
import { LEGAL } from "@/content/legal";
import { hashPassword } from "../lib/crypto";
import { BusinessError, need, needOrg, type Actor } from "../auth/actor";
import { hasPermission } from "../auth/rbac";
import { activateUsers } from "../admin/accounts";

export type SupplierSignup = {
  fullName: string; email: string; phone: string; password: string;
  businessName: string; legalName?: string; registrationNo?: string; district: string; address: string; acceptTerms: boolean;
  fulfilment?: "supplier_direct" | "gloma_fulfilment"; warehouseAddress?: string; warehouseDistrict?: string;
  bank?: { bankName: string; branchName: string; accountName: string; accountNumber: string };
};

export const SUPPLIER_AGREEMENT_VERSION = LEGAL["supplier-agreement"].version;

export async function registerSupplier(db: Db, input: SupplierSignup, ctx: Ctx, opts: { appUrl: string }) {
  const now = ctx.now ?? new Date();
  if (!(await rateLimit(db, `register:ip:${ctx.ip ?? "?"}`, 10, 3600_000, now))) throw new BusinessError("Too many sign-ups from this network. Please try again later.", "rate_limited");
  if (!input.acceptTerms) throw new BusinessError("Please accept the supplier terms to continue.", "terms", "acceptTerms");
  const email = normalizeEmail(input.email);
  const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
  if (exists) throw new BusinessError("An account with this email already exists. Sign in instead, or reset your password.", "email_taken", "email");
  const passwordHash = await hashPassword(input.password);
  let out: { userId: string; organizationId: string };
  try {
    out = await db.transaction(async (tx) => {
      const [u] = await tx.insert(users).values({ email, passwordHash, fullName: input.fullName.trim(), phone: normalizePhone(input.phone) }).returning({ id: users.id });
      const [o] = await tx.insert(organizations).values({
        name: input.businessName.trim(), legalName: input.legalName?.trim() || null, registrationNo: input.registrationNo?.trim() || null,
        contactEmail: email, contactPhone: normalizePhone(input.phone), district: input.district, address: input.address.trim(),
        ownerName: input.fullName.trim(), fulfilment: input.fulfilment ?? null,
        warehouseAddress: input.fulfilment === "supplier_direct" ? input.warehouseAddress?.trim() || null : null,
        warehouseDistrict: input.fulfilment === "supplier_direct" ? input.warehouseDistrict || null : null,
        agreementAcceptedAt: now, agreementVersion: SUPPLIER_AGREEMENT_VERSION,
      }).returning({ id: organizations.id });
      if (input.bank) await tx.insert(bankAccounts).values({ ownerType: "organization", ownerId: o.id, ...signupBank(input.bank), updatedBy: u.id });
      await tx.insert(userRoles).values({ userId: u.id, role: "supplier_owner", organizationId: o.id });
      return { userId: u.id, organizationId: o.id };
    });
  } catch (e) {
    if (String((e as { cause?: { message?: string } }).cause?.message ?? e).includes("users_email_uq")) throw new BusinessError("An account with this email already exists.", "email_taken", "email");
    throw e;
  }
  const token = await issueToken(db, out.userId, "email_verification", 48 * 3600_000, now);
  await queueEmail(db, {
    to: email, template: "verify_email", subject: "Confirm your email for Gloma Online suppliers",
    body: `Hello ${input.fullName.trim()},\n\nConfirm your email to continue your supplier application for ${input.businessName.trim()}:\n${opts.appUrl}/verify-email?token=${token}\n\nThis link works for 48 hours. If you did not sign up, ignore this email.\n\nGloma Online`,
  });
  await audit(db, ctx, "supplier.registered", { actor: out.userId, targetType: "organization", targetId: out.organizationId });
  return out;
}

/** Documents can be added or removed except while Gloma Online is reviewing them (approved suppliers keep theirs up to date). */
const EDITABLE: readonly string[] = ["pending_verification", "rejected", "approved"];

export async function addDocument(db: Db, actor: Actor, organizationId: string, doc: { kind: "business_registration" | "owner_nic" | "bank_proof" | "other"; storageKey: string; fileName: string; contentType: string; bytes: number }, ctx: Ctx) {
  needOrg(actor, organizationId, "supplier.profile.manage");
  const [org] = await db.select().from(organizations).where(eq(organizations.id, organizationId));
  if (!org || !EDITABLE.includes(org.status)) throw new BusinessError("Documents can't be changed while Gloma Online is reviewing your application.", "locked");
  const [count] = await db.select({ n: sql<number>`count(*)::int` }).from(supplierDocuments).where(eq(supplierDocuments.organizationId, organizationId));
  if (count.n >= 20) throw new BusinessError("You can upload up to 20 documents.", "too_many");
  const [row] = await db.insert(supplierDocuments).values({ organizationId, ...doc, uploadedBy: actor.userId }).returning();
  await audit(db, ctx, "supplier.document_added", { actor: actor.userId, targetType: "organization", targetId: organizationId, metadata: { kind: doc.kind, documentId: row.id } });
  return row;
}

export async function removeDocument(db: Db, actor: Actor, documentId: string, ctx: Ctx) {
  const [doc] = await db.select().from(supplierDocuments).where(eq(supplierDocuments.id, documentId));
  if (!doc) throw new BusinessError("Document not found.", "not_found");
  needOrg(actor, doc.organizationId, "supplier.profile.manage");
  const [org] = await db.select().from(organizations).where(eq(organizations.id, doc.organizationId));
  if (!EDITABLE.includes(org.status)) throw new BusinessError("Documents can't be changed while Gloma Online is reviewing your application.", "locked");
  await db.delete(supplierDocuments).where(eq(supplierDocuments.id, documentId));
  await audit(db, ctx, "supplier.document_removed", { actor: actor.userId, targetType: "organization", targetId: doc.organizationId, metadata: { documentId } });
  return doc; // caller deletes the stored file
}

export async function submitForReview(db: Db, actor: Actor, organizationId: string, ctx: Ctx) {
  needOrg(actor, organizationId, "supplier.profile.manage");
  const docs = await db.select({ kind: supplierDocuments.kind }).from(supplierDocuments).where(eq(supplierDocuments.organizationId, organizationId));
  if (!docs.some((d) => d.kind === "business_registration")) throw new BusinessError("Upload your business registration certificate first.", "missing_document");
  const [row] = await db.update(organizations).set({ status: "under_review", statusReason: null, updatedAt: ctx.now ?? new Date() })
    .where(and(eq(organizations.id, organizationId), inArray(organizations.status, ["pending_verification", "rejected"]))).returning({ id: organizations.id });
  if (!row) throw new BusinessError("This application has already been submitted.", "state");
  await audit(db, ctx, "supplier.submitted", { actor: actor.userId, targetType: "organization", targetId: organizationId });
}

/** The owner changes their business, warehouse and delivery details. Each change is in the audit log with the old values. */
export async function updateSupplierDetails(db: Db, actor: Actor, organizationId: string, d: SupplierDetails, ctx: Ctx) {
  needOrg(actor, organizationId, "supplier.profile.manage");
  const [org] = await db.select().from(organizations).where(eq(organizations.id, organizationId));
  if (!org) throw new BusinessError("Supplier not found.", "not_found");
  if (org.status === "under_review") throw new BusinessError("Your details can't be changed while Gloma Online is reviewing your application.", "locked");
  const direct = d.fulfilment === "supplier_direct";
  const next = {
    name: d.businessName.trim(), legalName: d.legalName.trim() || null, registrationNo: d.registrationNo.trim() || null,
    district: d.district, address: d.address.trim(),
    // Only when the form sent a delivery choice; otherwise the saved one is kept.
    ...(d.fulfilment ? { fulfilment: d.fulfilment, warehouseAddress: direct ? d.warehouseAddress.trim() : null, warehouseDistrict: direct ? d.warehouseDistrict : null } : {}),
  };
  const changed = (Object.keys(next) as (keyof typeof next)[]).filter((k) => (org[k] ?? null) !== next[k]);
  if (!changed.length) return { changed };
  await db.update(organizations).set({ ...next, updatedAt: ctx.now ?? new Date() }).where(eq(organizations.id, organizationId));
  await audit(db, ctx, "supplier.details_updated", { actor: actor.userId, targetType: "organization", targetId: organizationId, metadata: { changed, before: Object.fromEntries(changed.map((k) => [k, org[k]])) } });
  return { changed };
}

const TRANSITIONS = {
  approve: { from: ["pending_verification", "under_review"], to: "approved" }, // Gloma Online may approve before documents arrive
  reject: { from: ["under_review"], to: "rejected" },
  suspend: { from: ["approved"], to: "suspended" },
  reinstate: { from: ["suspended"], to: "approved" },
} as const;
export type SupplierDecision = keyof typeof TRANSITIONS;

export async function reviewSupplier(db: Db, actor: Actor, organizationId: string, decision: SupplierDecision, reason: string | null, ctx: Ctx) {
  need(actor, "suppliers.review");
  const t = TRANSITIONS[decision];
  if (!t) throw new BusinessError("Unknown decision.");
  const note = reason?.trim() || null;
  if ((decision === "reject" || decision === "suspend") && !note) throw new BusinessError("Give a reason; the supplier will see it.", "reason_required", "reason");
  const now = ctx.now ?? new Date();
  const [row] = await db.update(organizations).set({ status: t.to, statusReason: note, reviewedBy: actor.userId, reviewedAt: now, updatedAt: now })
    .where(and(eq(organizations.id, organizationId), inArray(organizations.status, [...t.from]))).returning();
  if (!row) throw new BusinessError("This supplier is not in a state where that decision applies. Reload the page.", "state");
  await audit(db, ctx, `supplier.${decision}`, { actor: actor.userId, targetType: "organization", targetId: organizationId, metadata: { reason: note } });
  if (decision === "approve") {
    const members = await db.select({ userId: userRoles.userId }).from(userRoles).where(eq(userRoles.organizationId, organizationId));
    await activateUsers(db, members.map((m) => m.userId), now); // they can sign in now
  }
  if (row.contactEmail) {
    const signIn = `Sign in here:\n${appUrl()}/signin\n\nUse the email address and password you signed up with. Forgot it? Choose a new one here:\n${appUrl()}/forgot-password`;
    const msg = { approve: `Your supplier account for ${row.name} is approved. You can now add your products.\n\n${signIn}`, reject: `Your supplier application needs changes:\n${note}\n\nUpdate your documents and submit again.`, suspend: `Your supplier account is suspended:\n${note}`, reinstate: `Your supplier account for ${row.name} is active again.\n\n${signIn}` }[decision];
    await queueEmail(db, { to: row.contactEmail, template: `supplier_${decision}`, subject: decision === "approve" ? "Your Gloma Online supplier account is approved" : `Gloma Online supplier account: ${row.name}`, body: `Hello ${row.ownerName ?? row.name},\n\n${msg}\n\nQuestions? Reply to this email.\n\nGloma Online` });
  }
  return row;
}

export async function listSuppliers(db: Db, actor: Actor, status?: string) {
  need(actor, "suppliers.review");
  const q = db.select().from(organizations).$dynamic();
  if (status) q.where(eq(organizations.status, status as typeof organizations.$inferSelect.status));
  return q.orderBy(sql`CASE WHEN ${organizations.status} = 'under_review' THEN 0 ELSE 1 END`, desc(organizations.updatedAt)).limit(200);
}

/** Documents and bank details for many suppliers at once, so reviewers can decide from the list. */
export async function supplierReviewExtras(db: Db, actor: Actor, ids: string[]) {
  need(actor, "suppliers.review");
  if (!ids.length) return { docs: new Map<string, (typeof supplierDocuments.$inferSelect)[]>(), banks: new Map<string, { bankName: string; branchName: string; accountName: string }>() };
  const [docRows, bankRows] = await Promise.all([
    db.select().from(supplierDocuments).where(inArray(supplierDocuments.organizationId, ids)).orderBy(supplierDocuments.createdAt),
    db.select({ ownerId: bankAccounts.ownerId, bankName: bankAccounts.bankName, branchName: bankAccounts.branchName, accountName: bankAccounts.accountName })
      .from(bankAccounts).where(and(eq(bankAccounts.ownerType, "organization"), inArray(bankAccounts.ownerId, ids))),
  ]);
  const docs = new Map<string, (typeof supplierDocuments.$inferSelect)[]>();
  for (const d of docRows) docs.set(d.organizationId, [...(docs.get(d.organizationId) ?? []), d]);
  return { docs, banks: new Map(bankRows.map(({ ownerId, ...b }) => [ownerId, b])) };
}

/** One organisation with its documents, for its own members or for reviewers. */
export async function getSupplier(db: Db, actor: Actor, organizationId: string) {
  if (!hasPermission(actor.grants, "suppliers.review")) needOrg(actor, organizationId, "supplier.access");
  const [org] = await db.select().from(organizations).where(eq(organizations.id, organizationId));
  if (!org) return null;
  const docs = await db.select().from(supplierDocuments).where(eq(supplierDocuments.organizationId, organizationId)).orderBy(supplierDocuments.createdAt);
  return { org, docs };
}

/** Access check for downloading one document. */
export async function documentFor(db: Db, actor: Actor, documentId: string) {
  const [doc] = await db.select().from(supplierDocuments).where(eq(supplierDocuments.id, documentId));
  if (!doc) return null;
  if (!hasPermission(actor.grants, "suppliers.review")) needOrg(actor, doc.organizationId, "supplier.profile.manage");
  return doc;
}
