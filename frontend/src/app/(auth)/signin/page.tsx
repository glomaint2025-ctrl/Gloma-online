import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell, SignIn } from "@/components/store/AuthForms";
import { getAuth } from "@/server/auth/session";
import { homeFor } from "@/server/auth/rbac";
import { robotSiteKey } from "@/server/auth/robot";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };
export const dynamic = "force-dynamic";

const NOTICES: Record<string, string> = {
  verified: "Your email is confirmed. You can now sign in.",
  reset: "Your password is changed. Sign in with the new one.",
  signedout: "You are signed out.",
};

const ERRORS: Record<string, string> = {
  google_failed: "Google sign-in could not be completed. Please try again.",
  google_unverified: "Your Google email address must be verified to sign in.",
  google_not_configured: "Google sign-in is not configured yet.",
  no_account: "There is no account with this Google email. Create your own shop or become a supplier first. To buy or track an order, you don't need an account.",
  suspended: "This account is currently unavailable. Contact Gloma Online support.",
  approval_pending: "Your supplier or reseller application is waiting for Gloma Online approval. You can sign in once it is approved.",
  application_rejected: "Gloma Online did not approve this application. Contact support if you think this is a mistake.",
};

export default async function SignInPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const auth = await getAuth();
  if (auth) {
    if (auth.mfaPending) redirect("/signin/mfa");
    redirect(homeFor(auth.grants));
  }
  const notice = Object.keys(NOTICES).find((k) => sp[k]);
  const errorMsg = sp.error ? ERRORS[sp.error] : undefined;
  const next = sp.next?.startsWith("/") && !sp.next.startsWith("//") ? sp.next : undefined;
  return (
    <AuthShell title="Your shop, your customers, zero stock." points={["Profit shown on every product", "Orders tracked to the doorstep", "Profits paid out to you"]}>
      <SignIn next={next} notice={notice ? NOTICES[notice] : undefined} initialError={errorMsg} googleEnabled robotKey={robotSiteKey()} />
    </AuthShell>
  );
}
