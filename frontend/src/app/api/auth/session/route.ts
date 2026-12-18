import { NextResponse } from "next/server";
import { getAuth } from "@/server/auth/session";
import { homeFor, isStaff, ORG_ROLES } from "@/server/auth/rbac";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await getAuth();
    if (!auth) return NextResponse.json({ signedIn: false });
    const home = auth.mfaPending ? "/signin/mfa" : homeFor(auth.grants);
    const label = isStaff(auth.grants)
      ? "Admin"
      : auth.grants.some((g) => ORG_ROLES.includes(g.role))
        ? "Supplier portal"
        : auth.grants.some((g) => g.role === "seller")
          ? "Reseller hub"
          : "My account";
    return NextResponse.json({
      signedIn: true,
      name: auth.user.fullName,
      home,
      label,
    });
  } catch {
    return NextResponse.json({ signedIn: false });
  }
}
