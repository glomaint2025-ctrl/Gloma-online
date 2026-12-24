import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isStaff } from "@/server/auth/rbac";
import { getAuth } from "@/server/auth/session";
import { AuthShell, ChangePassword } from "@/components/store/AuthForms";

export const metadata: Metadata = { title: "Choose your password", robots: { index: false } };

export default async function ChangePasswordPage() {
  const auth = await getAuth();
  if (!auth) redirect("/signin");
  if (auth.mfaPending) redirect("/signin/mfa");
  return (
    <AuthShell scene="deals" title="One more step." points={["Only you know your password", "Gloma Online can never see it", "Signs out other devices"]}>
      <ChangePassword forced={auth.user.mustChangePassword} staff={isStaff(auth.grants)} />
    </AuthShell>
  );
}
