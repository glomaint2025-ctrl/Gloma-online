import { BusinessError } from "../auth/actor";
import { databaseUrl, encryptionKey } from "../env";
import { decrypt, encrypt } from "./crypto";

/**
 * Encrypts a value for storage (AES-256-GCM, APP_ENCRYPTION_KEY). Refuses to use the built-in development key on a real
 * database: the live site could not read the value back.
 */
export function seal(plain: string, what: string) {
  if (!process.env.APP_ENCRYPTION_KEY && !databaseUrl().startsWith("pglite:")) {
    throw new BusinessError(`${what} can't be saved: APP_ENCRYPTION_KEY is not set on this server.`, "not_configured");
  }
  return encrypt(plain, encryptionKey());
}

/** The value, or null when it was stored with a different APP_ENCRYPTION_KEY. */
export function unseal(stored: string): string | null {
  try { return decrypt(stored, encryptionKey()); } catch { return null; }
}
