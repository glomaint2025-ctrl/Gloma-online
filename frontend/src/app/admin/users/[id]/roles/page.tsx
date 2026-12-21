import Link from "next/link";
import { and, eq, inArray, or } from "drizzle-orm";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/admin/ui";
import UserRoleEditor from "@/components/admin/UserRoleEditor";
import { requirePermission } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { organizations, shops, userRoles, users } from "@/server/db/schema";
import { isRole, type Role } from "@/server/auth/rbac";

export const metadata = { title: "Edit user role" };

export default async function EditUserRole({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const auth = await requirePermission("roles.manage", "/admin/users");
  const db = await getDb();
  const [user] = await db.select({ id: users.id, email: users.email, fullName: users.fullName })
    .from(users).where(eq(users.id, id));
  if (!user) notFound();
  if (user.id === auth.user.id) {
    return (
      <>
        <p style={{ marginBottom: ".8rem" }}><Link href="/admin/users">← Users</Link></p>
        <PageHead kicker="Users" title="Your role can't be changed here" lead="Ask another Super Admin to update your role." />
      </>
    );
  }

  const grants = await db.select({ role: userRoles.role, shopId: userRoles.shopId, organizationId: userRoles.organizationId })
    .from(userRoles).where(eq(userRoles.userId, user.id));
  const currentRoles = grants.map((grant) => grant.role).filter(isRole);
  const currentRole = currentRoles[0] ?? "customer";
  const currentShopId = grants.find((grant) => grant.role === "seller")?.shopId ?? "";
  const currentOrganizationId = grants.find((grant) => grant.organizationId)?.organizationId ?? "";
  const ownedShopRows = await db.select({ id: shops.id, name: shops.name, handle: shops.handle, status: shops.status })
    .from(shops).where(eq(shops.ownerUserId, user.id)).orderBy(shops.name);
  const orgIds = [...new Set(grants.map((grant) => grant.organizationId).filter((value): value is string => !!value))];
  const ownOrgCondition = orgIds.length
    ? or(inArray(organizations.id, orgIds), eq(organizations.contactEmail, user.email))
    : eq(organizations.contactEmail, user.email);
  const [ownedOrgRows, approvedOrgRows] = await Promise.all([
    db.select({ id: organizations.id, name: organizations.name, status: organizations.status })
      .from(organizations).where(ownOrgCondition).orderBy(organizations.name),
    db.select({ id: organizations.id, name: organizations.name, status: organizations.status })
      .from(organizations).where(eq(organizations.status, "approved")).orderBy(organizations.name),
  ]);
  const approvedById = new Map(approvedOrgRows.map((org) => [org.id, org]));
  const approvedOrganizations = [...approvedById.values()];

  return (
    <>
      <p style={{ marginBottom: ".8rem" }}><Link href="/admin/users">← Users</Link></p>
      <PageHead kicker="Users" title={`Edit role: ${user.fullName}`} lead={`Current role${currentRoles.length === 1 ? "" : "s"}: ${currentRoles.map((role) => role.replace(/_/g, " ")).join(", ") || "none"}. Saving replaces all current role grants; shops and supplier businesses are kept.`} />
      <UserRoleEditor
        user={user}
        currentRole={currentRole}
        currentShopId={currentShopId}
        currentOrganizationId={currentOrganizationId}
        shops={ownedShopRows}
        ownedOrganizations={ownedOrgRows}
        approvedOrganizations={approvedOrganizations}
      />
    </>
  );
}
