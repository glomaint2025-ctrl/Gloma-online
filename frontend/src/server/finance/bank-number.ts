import { seal, unseal } from "../lib/seal";

/** Shown in place of a number saved with a different APP_ENCRYPTION_KEY. Never pay to it. */
export const UNREADABLE = "Can't be read: ask the owner to save it again";

/** Bank account numbers are stored encrypted, like two-step sign-in secrets. */
export const sealAccountNumber = (plain: string) => seal(plain, "Bank details");

/** Numbers saved before encryption was added have no "v1." prefix (a real number can't contain a dot) and are returned as they are. */
export const openAccountNumber = (stored: string) => (stored.startsWith("v1.") ? unseal(stored) ?? UNREADABLE : stored);
