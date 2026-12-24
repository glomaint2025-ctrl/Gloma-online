import { hasPermission, type Grant, type Permission, type Role } from "../auth/rbac";

export type AdminDashboard = "platform" | "finance" | "support";

export type AdminNavItem = {
  href: string;
  label: string;
  icon: string;
  count?: number;
  /** The top bar groups sections under a few menus; items without a group sit in the bar itself. */
  group?: string;
};

const NAV_ITEMS: readonly (AdminNavItem & { permission: Permission; roles?: readonly Role[] })[] = [
  { href: "/admin", label: "Overview", icon: "dash", permission: "admin.access" },
  { href: "/admin/alerts", label: "Alerts", icon: "badge", permission: "orders.support" },
  { group: "Messages", href: "/admin/chats", label: "Reseller messages", icon: "chat", permission: "orders.support" },
  { group: "Messages", href: "/admin/help", label: "Help messages", icon: "help", permission: "orders.support" },
  { group: "Catalogue", href: "/admin/products", label: "Products", icon: "box", permission: "products.review" },
  { group: "Catalogue", href: "/admin/catalogue", label: "Catalogue", icon: "grid", permission: "products.review" },
  { group: "Catalogue", href: "/admin/categories", label: "Categories", icon: "tag", permission: "categories.manage" },
  { group: "Catalogue", href: "/admin/reviews", label: "Reviews", icon: "star", permission: "products.review" },
  { group: "People", href: "/admin/suppliers", label: "Suppliers", icon: "truck", permission: "suppliers.review" },
  { group: "People", href: "/admin/sellers", label: "Resellers", icon: "store", permission: "sellers.review" },
  { group: "People", href: "/admin/users", label: "Users", icon: "user", permission: "users.read" },
  { group: "People", href: "/admin/audit-logs", label: "Audit log", icon: "shield", permission: "audit.read" },
  { group: "Orders", href: "/admin/orders", label: "Orders", icon: "receipt", permission: "orders.support" },
  { group: "Orders", href: "/admin/warehouse", label: "Warehouse", icon: "home", permission: "orders.support" },
  { group: "Orders", href: "/admin/shipments", label: "Shipments", icon: "plane", permission: "orders.support" },
  { group: "Orders", href: "/admin/couriers", label: "Couriers", icon: "phone", permission: "couriers.manage" },
  { group: "Orders", href: "/admin/returns", label: "Returns", icon: "box", permission: "returns.manage" },
  { group: "More", href: "/admin/payouts", label: "Payouts", icon: "wallet", permission: "finance.read" },
  { group: "More", href: "/admin/integrations", label: "Integrations", icon: "grid", permission: "settings.manage" },
  { group: "More", href: "/admin/ai", label: "AI Insights", icon: "sparkle", permission: "admin.access", roles: ["super_admin", "platform_admin"] },
];

export function adminDashboardFor(grants: readonly Grant[]): AdminDashboard {
  if (hasPermission(grants, "suppliers.review")) return "platform";
  if (hasPermission(grants, "finance.read")) return "finance";
  return "support";
}

export function adminNavigationFor(
  grants: readonly Grant[],
  counts: { alerts: number; toApprove: number; help?: number; chats?: number },
): AdminNavItem[] {
  return NAV_ITEMS
    .filter(({ permission, roles }) =>
      hasPermission(grants, permission) && (!roles || grants.some((grant) => roles.includes(grant.role))))
    .map(({ permission: _permission, ...item }) => ({
      ...item,
      ...(item.href === "/admin/alerts" ? { count: counts.alerts } : {}),
      ...(item.href === "/admin/chats" ? { count: counts.chats ?? 0 } : {}),
      ...(item.href === "/admin/help" ? { count: counts.help ?? 0 } : {}),
      ...(item.href === "/admin/orders" ? { count: counts.toApprove } : {}),
    }));
}
