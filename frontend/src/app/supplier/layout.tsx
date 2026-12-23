import type { Metadata } from "next";
import "@/styles/store.css";
import "@/styles/reseller.css";
import { and, eq, inArray, ne, sql } from "drizzle-orm";
import TopShell from "@/components/ui/TopShell";
import { requirePermission } from "@/server/auth/session";
import { ORG_ROLES } from "@/server/auth/rbac";
import { getDb } from "@/server/db/client";
import { fulfilmentGroups, orders } from "@/server/db/schema";

export const metadata: Metadata = { title: { default: "Supplier portal", template: "%s · Supplier portal | Gloma Online" }, robots: { index: false, follow: false } };

const nav = (toPack: number) => [
  { href: "/supplier", label: "Overview", icon: "dash" },
  { href: "/supplier/verification", label: "Verification", icon: "shield" },
  { href: "/supplier/business", label: "Business details", icon: "store" },
  { href: "/supplier/products", label: "Products", icon: "box" },
  { href: "/supplier/inventory", label: "Inventory", icon: "grid" },
  { href: "/supplier/orders", label: "Orders", icon: "truck", count: toPack, countLabel: toPack ? `${toPack} to send` : undefined },
  { href: "/supplier/payments", label: "Payments", icon: "wallet" },
];

/** The pages shown as photos in the phone menu. */
const PHOTOS = [
  { href: "/supplier/orders", img: "/posters/dispatch-step.webp" },
  { href: "/supplier/products", img: "/products/kettle-sm.webp" },
  { href: "/supplier/inventory", img: "/posters/warehouse-step.webp" },
];

export default async function SupplierLayout({ children }: { children: React.ReactNode }) {
  const auth = await requirePermission("supplier.access", "/supplier");
  const roles = auth.grants.filter((g) => ORG_ROLES.includes(g.role)).map((g) => g.role.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()));
  const roleText = [...new Set(roles)].join(" · ");
  const orgId = auth.grants.find((g) => g.organizationId)?.organizationId;
  // Parcels still to be sent, for the number on "Orders".
  const [{ n }] = orgId ? await (await getDb()).select({ n: sql<number>`count(*)::int` }).from(fulfilmentGroups).innerJoin(orders, eq(orders.id, fulfilmentGroups.orderId))
    .where(and(eq(fulfilmentGroups.organizationId, orgId), eq(fulfilmentGroups.source, "supplier"), inArray(fulfilmentGroups.status, ["stock_reserved", "processing", "packed", "ready_for_dispatch"]), ne(orders.status, "cancelled"))) : [{ n: 0 }];
  return (
    <div className="rh">
    <TopShell area="Supplier portal" root="/supplier" nav={nav(n)} help="/supplier/help" photos={PHOTOS} cta={{ href: "/supplier/products/new", label: "Add product" }} place={{ name: "Supplier portal", sub: roleText || undefined }} user={{ name: auth.user.fullName, email: auth.user.email }}>
      {children}
    </TopShell>
    </div>
  );
}
