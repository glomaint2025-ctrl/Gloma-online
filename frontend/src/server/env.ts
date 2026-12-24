import "server-only";

/** Central place for server configuration. Every variable is documented in .env.example. */
export const isProduction = () => process.env.NODE_ENV === "production" && process.env.APP_ENV !== "development";

export function databaseUrl() {
  const url = process.env.DATABASE_URL;
  if (url) return url;
  if (process.env.NODE_ENV === "production") throw new Error("DATABASE_URL is not set");
  return "pglite:.data/dev-db";
}

/** 32-byte key (base64) for encrypting secrets at rest, e.g. TOTP seeds. */
export function encryptionKey(): Buffer {
  const raw = process.env.APP_ENCRYPTION_KEY;
  if (raw) {
    const key = Buffer.from(raw, "base64");
    if (key.length !== 32) throw new Error("APP_ENCRYPTION_KEY must be 32 bytes, base64-encoded");
    return key;
  }
  if (process.env.NODE_ENV === "production") throw new Error("APP_ENCRYPTION_KEY is not set");
  return Buffer.alloc(32, 7); // development-only fixed key; never used in production
}

function origin(value: string) {
  const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("APP_URL must use HTTP or HTTPS");
  if (isProduction() && url.protocol !== "https:") throw new Error("APP_URL must use HTTPS in production");
  if (isProduction() && ["localhost", "127.0.0.1", "::1"].includes(url.hostname)) {
    throw new Error("APP_URL must be a public website address in production, not localhost");
  }
  return url.origin;
}

export function appUrl() {
  if (process.env.APP_URL) return origin(process.env.APP_URL);

  if (process.env.VERCEL_ENV === "production") {
    const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
    if (host) return origin(host);
  } else if (process.env.VERCEL_URL) {
    return origin(process.env.VERCEL_URL);
  }

  if (process.env.NEXT_PUBLIC_SITE_URL) return origin(process.env.NEXT_PUBLIC_SITE_URL);
  if (isProduction()) throw new Error("Set APP_URL or NEXT_PUBLIC_SITE_URL to the public website address");
  return "http://localhost:3100";
}

/** Seller shops go live without manual review when true (platform policy; default off in production). */
export const sellerAutoApprove = () => (process.env.SELLER_AUTO_APPROVE ?? (process.env.NODE_ENV === "production" ? "false" : "true")) === "true";

/** Development tools such as the email outbox viewer. Never on in production unless explicitly enabled. */
export const devToolsEnabled = () => process.env.NODE_ENV !== "production" || process.env.ENABLE_DEV_TOOLS === "true";
/** The test courier (generated waybill numbers, simulated tracking) is never offered in production unless switched on for a test deployment. */
export const sandboxCourierEnabled = () => process.env.NODE_ENV !== "production" || process.env.ENABLE_SANDBOX_COURIER === "true";

export type EmailProvider = "resend" | "smtp";

/** Configured outgoing email provider, or null when running in dev-outbox mode. */
export function emailProvider(): EmailProvider | null {
  if (process.env.RESEND_API_KEY || process.env.EMAIL_PROVIDER_API_KEY) return "resend";
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) return "smtp";
  return null;
}

export const emailProviderConfigured = () => emailProvider() !== null;

/** Gloma Online's inbox for "Get help" messages. SUPPORT_EMAIL can point it elsewhere. */
export const DEFAULT_SUPPORT_EMAIL = "glomaint2025@gmail.com";
export function supportEmail(): string | null {
  const raw = process.env.SUPPORT_EMAIL || DEFAULT_SUPPORT_EMAIL;
  const addr = (raw.match(/<([^>]+)>/)?.[1] ?? raw).trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr) && !addr.endsWith("@resend.dev") ? addr : null;
}

/** Every email shows "Gloma Online" as the sender; EMAIL_FROM only decides the address, whatever name was typed into it. */
export function emailFrom() {
  const raw = process.env.EMAIL_FROM || process.env.SMTP_USER || "onboarding@resend.dev";
  return `Gloma Online <${(raw.match(/<([^>]+)>/)?.[1] ?? raw).trim()}>`;
}
