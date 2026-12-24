import type { Metadata } from "next";
import "@/styles/store.css";
import TopShell from "@/components/ui/TopShell";
import { requirePermission } from "@/server/auth/session";
import { STAFF_ROLES, hasPermission } from "@/server/auth/rbac";
import { getDb } from "@/server/db/client";
import { unreadAlertCount, waitingCount } from "@/server/admin/alerts";
import { staffUnreadChats } from "@/server/support/chat";
import { newHelpCount } from "@/server/support/service";
import { adminNavigationFor } from "@/server/admin/access";
import { orders } from "@/server/db/schema";
import { inArray, sql } from "drizzle-orm";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin | Gloma Online" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const auth = await requirePermission("admin.access", "/admin");
  const roles = [...new Set(auth.grants.filter((g) => STAFF_ROLES.includes(g.role)).map((g) => g.role.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase())))];
  const orderStaff = hasPermission(auth.grants, "orders.support");
  const db = await getDb();
  const [unread, [pending], help, waiting, chats] = orderStaff ? await Promise.all([
    unreadAlertCount(db),
    db.select({ n: sql<number>`count(*)::int` }).from(orders).where(inArray(orders.status, ["pending_confirmation", "out_of_stock"])),
    newHelpCount(db),
    waitingCount(db, auth.grants),
    staffUnreadChats(db),
  ]) : [0, [{ n: 0 }], 0, 0, 0];
  return (
    <TopShell area="Gloma Online admin" root="/admin" place={{ name: "Admin", sub: roles.join(" · ") || undefined }}
      user={{ name: auth.user.fullName, email: auth.user.email }} tools={hasPermission(auth.grants, "users.manage") ? [{ href: "/admin/message", label: "Message people", icon: "mail" }] : undefined}
      nav={adminNavigationFor(auth.grants, { alerts: unread + waiting, toApprove: pending.n, help, chats })}>
      {children}
    </TopShell>
  );
}
