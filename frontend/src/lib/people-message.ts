/** The text of a message from Gloma Online staff to someone who signed up. The admin page and the server both use it, so email and WhatsApp say the same. */
export type PersonKind = "Supplier" | "Reseller";
export type Person = {
  id: string; name: string; email: string; phone: string | null; kinds: PersonKind[]; place: string | null;
  /** Approved, so signing in works now. */
  approved: boolean;
  signedIn: boolean;
};

export const MESSAGE_MAX = 2000;
export const SUBJECT_MAX = 120;
/** People per request: each email takes about a second, and the page shows progress between requests. */
export const MESSAGE_BATCH = 5;

export const SIGN_IN_SUBJECT = "Sign in to your Gloma Online account";
export const SIGN_IN_TEXT = "Thank you for signing up with Gloma Online. Your account is here whenever you need it.";

export function messageBody(p: Pick<Person, "name" | "approved">, text: string, link: boolean, site: string) {
  const parts = [`Hello ${p.name.trim()},`, text.trim()];
  if (link) {
    parts.push(`${p.approved ? "Sign in here:" : "We are still checking your account. Once it is approved, sign in here:"}\n${site}/signin`);
    parts.push(`Use the email address and password you signed up with. Forgot your password? Choose a new one here:\n${site}/forgot-password`);
  }
  parts.push("Gloma Online");
  return parts.join("\n\n");
}

/** "0771234567" or "+94771234567" → "94771234567", the form WhatsApp and SMS links need. Null when it is not a mobile number. */
export function intlPhone(phone: string | null) {
  const d = (phone ?? "").replace(/\D/g, "");
  const n = d.startsWith("94") ? d : d.startsWith("0") ? `94${d.slice(1)}` : "";
  return /^947\d{8}$/.test(n) ? n : null;
}
