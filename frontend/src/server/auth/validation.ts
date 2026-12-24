import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().max(254, "That email is too long.").pipe(z.email("Enter a valid email address."));

/** Resellers, suppliers and customers may choose any password (the owner's decision); sign-in still stops after 5 wrong tries. */
export const passwordSchema = z.string().min(1, "Enter a password.").max(128, "Use 128 characters or fewer.");

/** Gloma Online staff can see every shop, order and bank account, so their passwords stay long. */
export const staffPasswordSchema = z.string()
  .min(10, "Use at least 10 characters.")
  .max(128, "Use 128 characters or fewer.")
  .refine((p) => /[a-zA-Z]/.test(p) && /[0-9\W_]/.test(p), "Mix letters with numbers or symbols.");

export const phoneSchema = z.string().trim()
  .transform((p) => p.replace(/[\s-]/g, ""))
  .refine((p) => /^(?:\+94|0)7\d{8}$/.test(p), "Enter a Sri Lankan mobile number, e.g. 07X XXX XXXX.");

/** Sri Lankan NIC: old (9 digits + V/X) or new (12 digits). */
export const nicSchema = z.string().trim().toUpperCase()
  .transform((s) => s.replace(/\s+/g, ""))
  .refine((s) => /^(?:\d{9}[VX]|\d{12})$/.test(s), "Enter your NIC number, e.g. 901234567V or 199012345678.");

export const SELL_CHANNELS = ["Facebook", "WhatsApp", "TikTok", "Instagram", "Website", "OnlineXco"] as const;
export const FULFILMENT = ["supplier_direct", "gloma_fulfilment"] as const;

/** The account number is typed twice, so a slip in one of them is caught. */
export const ACCOUNT_MISMATCH = "The two account numbers don't match. Please check them.";
export const sameAccount = (a: string, b: string) => a.replace(/[\s-]+/g, "") === b.replace(/[\s-]+/g, "");

export const bankSchema = z.object({
  bankName: z.string().trim().min(2, "Enter the bank name.").max(80),
  branchName: z.string().trim().min(2, "Enter the branch name.").max(80),
  accountName: z.string().trim().min(2, "Enter the account holder's name.").max(120),
  accountNumber: z.string().transform((s) => s.replace(/\s+/g, "")).refine((s) => /^[0-9A-Za-z-]{6,26}$/.test(s), "Enter a valid account number (6–26 characters)."),
  accountNumberAgain: z.string().optional(), // the forms always send it
}).superRefine((b, c) => {
  if (b.accountNumberAgain !== undefined && !sameAccount(b.accountNumber, b.accountNumberAgain)) c.addIssue({ code: "custom", path: ["accountNumberAgain"], message: b.accountNumberAgain.trim() ? ACCOUNT_MISMATCH : "Type the account number again." });
}).transform(({ accountNumberAgain: _again, ...b }) => b);
export type BankInput = z.infer<typeof bankSchema>;

export const handleSchema = z.string().trim().toLowerCase()
  .regex(/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/, "Use 3–40 letters, numbers or hyphens (not at the start or end).");

import { DISTRICTS } from "@/store/districts";
export { DISTRICTS };

export const sellerSignupSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your name.").max(120),
  email: emailSchema,
  phone: phoneSchema,
  password: passwordSchema,
  shopName: z.string().trim().min(3, "Shop names need at least 3 characters.").max(60),
  handle: z.string().optional(), // made by the server from the shop name
  district: z.enum(DISTRICTS, { error: "Choose your district." }),
  nic: nicSchema,
  address: z.string().trim().min(5, "Enter your address.").max(300),
  sellChannels: z.array(z.enum(SELL_CHANNELS)).optional().default([]), // asked later on My details, not at sign-up
  bank: bankSchema.optional(), // can be added later, before the first withdrawal
  acceptTerms: z.literal(true, { error: "Please accept the reseller terms to continue." }),
});

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password.").max(128),
});

export const slugifyHandle = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

/** First error message per field, for forms. */
export function fieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of err.issues) {
    const k = String((i.path[0] === "bank" ? i.path[1] : i.path[0]) ?? "_"); // bank.x errors show on the x field
    out[k] ??= i.message;
  }
  return out;
}

/** The business and warehouse part of a supplier: used at sign-up and when the supplier edits it later. */
const supplierBusinessFields = {
  businessName: z.string().trim().min(2, "Enter your business name.").max(120),
  legalName: z.string().trim().max(160).optional().default(""),
  registrationNo: z.string().trim().max(60).optional().default(""),
  district: z.enum(DISTRICTS, { error: "Choose your district." }),
  address: z.string().trim().min(5, "Enter your business address.").max(300),
  fulfilment: z.enum(FULFILMENT, { error: "Choose how your orders are shipped." }),
  warehouseAddress: z.string().trim().max(300).optional().default(""),
  warehouseDistrict: z.string().trim().optional().default(""),
};
const warehouseCheck = (d: { fulfilment?: string; warehouseAddress: string; warehouseDistrict: string }, c: z.RefinementCtx) => {
  if (d.fulfilment === "supplier_direct" && d.warehouseAddress.length < 5) c.addIssue({ code: "custom", path: ["warehouseAddress"], message: "Enter the address your orders ship from." });
  if (d.fulfilment === "supplier_direct" && !(DISTRICTS as readonly string[]).includes(d.warehouseDistrict)) c.addIssue({ code: "custom", path: ["warehouseDistrict"], message: "Choose the warehouse district." });
};
// Delivery is no longer asked of suppliers (sign-up or later); when absent, what is saved stays as it is.
export const supplierDetailsSchema = z.object({ ...supplierBusinessFields, fulfilment: z.enum(FULFILMENT).optional() }).superRefine(warehouseCheck);
export type SupplierDetails = z.infer<typeof supplierDetailsSchema>;

export const supplierSignupSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your name.").max(120),
  email: emailSchema,
  phone: phoneSchema,
  password: passwordSchema,
  ...supplierBusinessFields,
  // Delivery is chosen later on the business details page, not at sign-up.
  fulfilment: z.enum(FULFILMENT).optional(),
  bank: bankSchema,
  acceptTerms: z.literal(true, { error: "Please accept the supplier agreement to continue." }),
}).superRefine(warehouseCheck);

/** What a reseller can change about themselves later. */
export const sellerDetailsSchema = z.object({
  nic: nicSchema,
  address: z.string().trim().min(5, "Enter your address.").max(300),
  district: z.enum(DISTRICTS, { error: "Choose your district." }),
  sellChannels: z.array(z.enum(SELL_CHANNELS)).optional().default([]), // asked later on My details, not at sign-up
});
export type SellerDetails = z.infer<typeof sellerDetailsSchema>;
