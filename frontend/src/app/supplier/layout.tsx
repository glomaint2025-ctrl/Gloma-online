import type { Metadata } from "next";
import "@/styles/store.css";
import TopShell from "@/components/ui/TopShell";
import { requirePermission } from "@/server/auth/session";
import { ORG_ROLES } from "@/server/auth/rbac";

export const metadata: Metadata = { title: { default: "Supplier portal", template: "%s · Supplier portal | Gloma Online" }, robots: { index: false, follow: false } };

const NAV = [
  { href: "/supplier", label: "Overview", icon: "dash" },
  { href: "/supplier/verification", label: "Verification", icon: "shield" },
  { href: "/supplier/business", label: "Business details", icon: "store" },
  { href: "/supplier/products", label: "Products", icon: "box" },
  { href: "/supplier/inventory", label: "Inventory", icon: "grid" },
  { href: "/supplier/orders", label: "Orders", icon: "truck" },
  { href: "/supplier/payments", label: "Payments", icon: "wallet" },
];

export default async function SupplierLayout({ children }: { children: React.ReactNode }) {
  const auth = await requirePermission("supplier.access", "/supplier");
  const roles = auth.grants.filter((g) => ORG_ROLES.includes(g.role)).map((g) => g.role.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()));
  const roleText = [...new Set(roles)].join(" · ");
  return (
    <TopShell area="Supplier portal" root="/supplier" nav={NAV} help="/supplier/help" place={{ name: "Supplier portal", sub: roleText || undefined }} user={{ name: auth.user.fullName, email: auth.user.email }}>
      {children}
    </TopShell>
  );
}
