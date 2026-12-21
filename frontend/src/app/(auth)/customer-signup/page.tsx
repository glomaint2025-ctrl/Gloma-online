import type { Metadata } from "next";
import { AuthShell } from "@/components/store/AuthForms";
import CustomerSignup from "@/components/store/CustomerSignup";

export const metadata: Metadata = { title: "Create a customer account", description: "Create a Gloma Online account and start shopping." };

export default function CustomerSignupPage() {
  return (
    <AuthShell title="Find what you need, all in one place." points={["Browse the full catalogue", "Order online with cash on delivery", "Track your orders"]}>
      <CustomerSignup />
    </AuthShell>
  );
}
