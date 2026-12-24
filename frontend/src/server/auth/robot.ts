/**
 * The "I am not a robot" check on the sign-in form (Cloudflare Turnstile). On only when both keys are set.
 * Only the one-time token goes to Cloudflare from here: no email, password or address of the visitor.
 */
const VERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
export const ROBOT_FIELD = "cf-turnstile-response"; // the hidden field the box adds to the form

/** The public key for the box, or null when the check is off. */
export function robotSiteKey(): string | null {
  const key = process.env.TURNSTILE_SITE_KEY?.trim();
  return key && process.env.TURNSTILE_SECRET_KEY?.trim() ? key : null;
}

/**
 * True when Cloudflare says a person ticked the box (or the check is off). A token works once and for 5 minutes.
 * If Cloudflare is down or our secret key is wrong, sign-in stays open (nobody, admins included, would get in otherwise);
 * the sign-in limits still apply, and the problem is logged.
 */
export async function passedRobotCheck(token: unknown, get: typeof fetch = fetch): Promise<boolean> {
  if (!robotSiteKey()) return true;
  if (typeof token !== "string" || !token || token.length > 2048) return false;
  try {
    const r = await get(VERIFY, {
      method: "POST", signal: AbortSignal.timeout(6000),
      body: new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY!.trim(), response: token }),
    });
    const d = await r.json() as { success?: boolean; "error-codes"?: string[] };
    if (d.success === true) return true;
    const ours = (d["error-codes"] ?? []).filter((c) => /secret|internal-error/.test(c));
    if (!ours.length) return false;
    console.error("[robot-check] not working, sign-in let through:", ours.join(", "));
    return true;
  } catch (e) {
    console.error("[robot-check] Cloudflare did not answer, sign-in let through:", e instanceof Error ? e.message : e);
    return true;
  }
}
