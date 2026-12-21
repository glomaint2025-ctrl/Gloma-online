import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import { sessions, userRoles, users } from "@/server/db/schema";
import { randomToken, sha256 } from "@/server/lib/crypto";
import { approvalStatusFor, audit, grantsOf, SESSION_TTL_MS, STAFF_SESSION_TTL_MS } from "@/server/auth/service";
import { homeFor, isStaff, requiresMfa } from "@/server/auth/rbac";
import { SESSION_COOKIE } from "@/server/auth/session";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const origin = url.origin;
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const savedState = req.cookies.get("gloma_oauth_state")?.value;

  const fail = (reason: string) => {
    const r = NextResponse.redirect(`${origin}/signin?error=${reason}`);
    r.cookies.delete("gloma_oauth_state");
    return r;
  };

  if (!code || !state || !savedState || state !== savedState) {
    return fail("google_failed");
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return fail("google_not_configured");
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${origin}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });
    if (!tokenRes.ok) return fail("google_failed");
    const tokens = (await tokenRes.json()) as { access_token?: string };
    if (!tokens.access_token) return fail("google_failed");

    const profileRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (!profileRes.ok) return fail("google_failed");
    const profile = (await profileRes.json()) as { email?: string; email_verified?: boolean; name?: string };
    if (!profile.email || !profile.email_verified) return fail("google_unverified");

    const email = profile.email.trim().toLowerCase();
    const fullName = (profile.name ?? email.split("@")[0]).trim().slice(0, 120);
    const now = new Date();
    const ip = (req.headers.get("x-forwarded-for")?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "").trim() || null;
    const userAgent = req.headers.get("user-agent")?.slice(0, 300) ?? null;

    const db = await getDb();
    let [user] = await db.select().from(users).where(eq(users.email, email));

    if (!user) {
      // First-time Google sign-in: create an active customer account.
      user = await db.transaction(async (tx) => {
        const [u] = await tx
          .insert(users)
          .values({
            email,
            fullName,
            status: "active",
            emailVerifiedAt: now,
            lastLoginAt: now,
          })
          .returning();
        await tx.insert(userRoles).values({ userId: u.id, role: "customer" });
        return u;
      });
      await audit(db, { ip, userAgent }, "auth.google_registered", { actor: user.id, targetType: "user", targetId: user.id });
    } else {
      if (user.status === "suspended" || user.status === "disabled") {
        return fail("suspended");
      }
      if (user.status === "pending_verification") {
        await db
          .update(users)
          .set({ status: "active", emailVerifiedAt: user.emailVerifiedAt ?? now, lastLoginAt: now, updatedAt: now })
          .where(eq(users.id, user.id));
      } else {
        await db.update(users).set({ lastLoginAt: now, updatedAt: now }).where(eq(users.id, user.id));
      }
      await audit(db, { ip, userAgent }, "auth.google_signin", { actor: user.id, targetType: "user", targetId: user.id });
    }

    const grants = await grantsOf(db, user.id);
    const approval = await approvalStatusFor(db, user.id, grants);
    if (approval) {
      await audit(db, { ip, userAgent }, "auth.signin_blocked", { actor: user.id, targetType: "user", targetId: user.id, metadata: { reason: approval } });
      return fail(approval === "rejected" ? "application_rejected" : "approval_pending");
    }
    const ttl = isStaff(grants) ? STAFF_SESSION_TTL_MS : SESSION_TTL_MS;
    const expiresAt = new Date(now.getTime() + ttl);
    const rawSessionToken = randomToken(32);

    await db.insert(sessions).values({
      id: sha256(rawSessionToken),
      userId: user.id,
      expiresAt,
      lastSeenAt: now,
      ip,
      userAgent,
    });

    const needsMfa = !!user.mfaEnabledAt || requiresMfa(grants);
    const destination = needsMfa ? "/signin/mfa" : homeFor(grants);
    const res = NextResponse.redirect(`${origin}${destination}`);
    res.cookies.delete("gloma_oauth_state");
    res.cookies.set(SESSION_COOKIE, rawSessionToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      expires: expiresAt,
    });
    return res;
  } catch (err) {
    console.error("[google-oauth] callback error:", err);
    return fail("google_failed");
  }
}
