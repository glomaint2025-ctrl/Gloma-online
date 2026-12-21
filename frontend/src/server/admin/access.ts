import { hasPermission, type Grant, type Permission, type Role } from "../auth/rbac";

export type AdminDashboard = "platform" | "finance" | "support";

export type AdminNavItem = {
  href: string;
  label: string;
  icon: string;
  count?: number;
};

const NAV_ITEMS: readonly (AdminNavItem & { permission: Permission; roles?: readonly Role[] })[] = [
  { href: "/admin", label: "Overview", icon: "dash", permission: "admin.access" },
  { href: "/admin/alerts", label: "Alerts", icon: "badge", permission: "orders.support" },
  { href: "/admin/suppliers", label: "Suppliers", icon: "truck", permission: "suppliers.review" },
  { href: "/admin/products", label: "Products", icon: "box", permission: "products.review" },
  { href: "/admin/catalogue", label: "Catalogue", icon: "grid", permission: "products.review" },
  { href: "/admin/categories", label: "Categories", icon: "tag", permission: "categories.manage" },
  { href: "/admin/sellers", label: "Resellers", icon: "store", permission: "sellers.review" },
  { href: "/admin/users", label: "Users", icon: "user", permission: "users.read" },
  { href: "/admin/audit-logs", label: "Audit log", icon: "shield", permission: "audit.read" },
  { href: "/admin/orders", label: "Orders", icon: "receipt", permission: "orders.support" },
  { href: "/admin/warehouse", label: "Warehouse", icon: "home", permission: "orders.support" },
  { href: "/admin/shipments", label: "Shipments", icon: "plane", permission: "orders.support" },
  { href: "/admin/couriers", label: "Couriers", icon: "phone", permission: "couriers.manage" },
  { href: "/admin/returns", label: "Returns", icon: "box", permission: "returns.manage" },
  { href: "/admin/payouts", label: "Payouts", icon: "wallet", permission: "finance.read" },
  { href: "/admin/integrations", label: "Integrations", icon: "grid", permission: "settings.manage" },
  { href: "/admin/ai", label: "AI Insights", icon: "sparkle", permission: "admin.access", roles: ["super_admin", "platform_admin"] },
];

export function adminDashboardFor(grants: readonly Grant[]): AdminDashboard {
  if (hasPermission(grants, "suppliers.review")) return "platform";
  if (hasPermission(grants, "finance.read")) return "finance";
  return "support";
}

export function adminNavigationFor(
  grants: readonly Grant[],
  counts: { alerts: number; toApprove: number },
): AdminNavItem[] {
  return NAV_ITEMS
    .filter(({ permission, roles }) =>
      hasPermission(grants, permission) && (!roles || grants.some((grant) => roles.includes(grant.role))))
    .map(({ permission: _permission, ...item }) => ({
      ...item,
      ...(item.href === "/admin/alerts" ? { count: counts.alerts } : {}),
      ...(item.href === "/admin/orders" ? { count: counts.toApprove } : {}),
    }));
}
