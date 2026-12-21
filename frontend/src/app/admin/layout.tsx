import type { Metadata } from "next";
import "@/styles/store.css";
import PortalShell from "@/components/admin/PortalShell";
import { requirePermission } from "@/server/auth/session";
import { STAFF_ROLES, hasPermission } from "@/server/auth/rbac";
import { getDb } from "@/server/db/client";
import { unreadAlertCount } from "@/server/admin/alerts";
import { adminNavigationFor } from "@/server/admin/access";
import { orders } from "@/server/db/schema";
import { inArray, sql } from "drizzle-orm";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin | Gloma Online" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const auth = await requirePermission("admin.access", "/admin");
  const roles = auth.grants.filter((g) => STAFF_ROLES.includes(g.role)).map((g) => g.role.replace(/_/g, " "));
  const orderStaff = hasPermission(auth.grants, "orders.support");
  const db = await getDb();
  const [alerts, [pending]] = orderStaff ? await Promise.all([
    unreadAlertCount(db),
    db.select({ n: sql<number>`count(*)::int` }).from(orders).where(inArray(orders.status, ["pending_confirmation", "out_of_stock"])),
  ]) : [0, [{ n: 0 }]];
  return <PortalShell area="Gloma Online admin" user={{ name: auth.user.fullName, email: auth.user.email }} roles={roles} nav={adminNavigationFor(auth.grants, { alerts, toApprove: pending.n })}>{children}</PortalShell>;
}
