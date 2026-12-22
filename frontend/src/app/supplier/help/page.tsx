import type { Metadata } from "next";
import { supplierContext } from "@/server/auth/current";
import { supportEmail } from "@/server/env";
import HelpForm from "@/components/account/HelpForm";

export const metadata: Metadata = { title: "Help" };

export default async function HelpPage() {
  const { auth } = await supplierContext();
  return (
    <>
      <div className="d-top">
        <div>
          <h1>Get help</h1>
          <p>Stuck with an order, a payment or your account? Send us a message and the Gloma Online team will email you back.</p>
        </div>
      </div>
      <HelpForm area="supplier" email={auth.user.email} inbox={supportEmail()} />
    </>
  );
}
