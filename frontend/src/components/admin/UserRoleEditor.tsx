"use client";

import { useState } from "react";
import { ActionForm, FieldError } from "./ActionForm";
import { changeUserRoleAction } from "@/server/admin/actions";
import { DISTRICTS } from "@/server/auth/validation";
import type { Role } from "@/server/auth/rbac";

type ShopOption = { id: string; name: string; handle: string; status: string };
type OrganizationOption = { id: string; name: string; status: string };
type Props = {
  user: { id: string; email: string; fullName: string };
  currentRole: Role;
  currentShopId: string;
  currentOrganizationId: string;
  shops: ShopOption[];
  ownedOrganizations: OrganizationOption[];
  approvedOrganizations: OrganizationOption[];
};

const ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: "customer", label: "Customer" },
  { value: "seller", label: "Reseller" },
  { value: "supplier_owner", label: "Supplier owner" },
  { value: "supplier_staff", label: "Supplier staff" },
  { value: "warehouse_operator", label: "Warehouse staff" },
  { value: "super_admin", label: "Super Admin" },
  { value: "platform_admin", label: "Platform Admin" },
  { value: "finance_officer", label: "Finance Officer" },
  { value: "support_officer", label: "Operations Manager / Support Officer" },
  { value: "courier_operator", label: "Courier Operator" },
];

const slugify = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

function Field({ id, label, name, children }: { id: string; label: string; name: string; children: React.ReactNode }) {
  return (
    <div className="s-field">
      <label htmlFor={id}>{label}</label>
      {children}
      <FieldError name={name} />
    </div>
  );
}

export default function UserRoleEditor({ user, currentRole, currentShopId, currentOrganizationId, shops, ownedOrganizations, approvedOrganizations }: Props) {
  const [role, setRole] = useState<Role>(currentRole);
  const [shopId, setShopId] = useState(currentShopId);
  const [organizationId, setOrganizationId] = useState(currentOrganizationId);
  const [shopName, setShopName] = useState("");
  const [handle, setHandle] = useState("");
  const [handleEdited, setHandleEdited] = useState(false);
  const needsShop = role === "seller";
  const needsNewShop = needsShop && !shopId;
  const needsSupplier = role === "supplier_owner";
  const needsNewSupplier = needsSupplier && !organizationId;
  const needsApprovedOrganization = role === "supplier_staff" || role === "warehouse_operator";

  return (
    <section className="p-card" style={{ maxWidth: 720 }}>
      <h2>Account role</h2>
      <p style={{ color: "var(--muted)", marginBottom: "1rem" }}>
        {user.fullName} · {user.email}. Saving replaces all current role grants. Existing shops and supplier businesses are kept.
      </p>
      <ActionForm action={changeUserRoleAction}>
        <input type="hidden" name="userId" value={user.id} />
        <Field id="ur-role" label="New role" name="role">
          <select id="ur-role" name="role" value={role} onChange={(event) => {
            const next = event.target.value as Role;
            setRole(next);
            if (next === "supplier_staff" || next === "warehouse_operator") {
              if (!approvedOrganizations.some((org) => org.id === organizationId)) setOrganizationId(approvedOrganizations[0]?.id ?? "");
            } else if (next === "supplier_owner" && !ownedOrganizations.some((org) => org.id === organizationId)) {
              setOrganizationId("");
            }
          }}>
            {ROLE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </Field>

        {needsShop && (
          <>
            <p className="o-sub">A new reseller shop stays pending until an administrator approves it. The user cannot sign in to the reseller area before approval.</p>
            <Field id="ur-shop" label="Reseller shop" name="shopId">
              <select id="ur-shop" name="shopId" value={shopId} onChange={(event) => setShopId(event.target.value)}>
                <option value="">Create a new pending shop</option>
                {shops.map((shop) => <option key={shop.id} value={shop.id}>{shop.name} · {shop.status.replace(/_/g, " ")}</option>)}
              </select>
            </Field>
            {needsNewShop && (
              <>
                <Field id="ur-shop-name" label="Shop name" name="shopName">
                  <input id="ur-shop-name" name="shopName" maxLength={60} value={shopName} onChange={(event) => {
                    const next = event.target.value;
                    setShopName(next);
                    if (!handleEdited) setHandle(slugify(next));
                  }} />
                </Field>
                <Field id="ur-handle" label="Shop link" name="handle">
                  <input id="ur-handle" name="handle" maxLength={40} value={handle} onChange={(event) => {
                    setHandleEdited(true);
                    setHandle(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                  }} />
                </Field>
                <Field id="ur-shop-district" label="District" name="district">
                  <select id="ur-shop-district" name="district" defaultValue="">
                    <option value="">Choose…</option>
                    {DISTRICTS.map((district) => <option key={district} value={district}>{district}</option>)}
                  </select>
                </Field>
                <label className="s-check">
                  <input type="checkbox" name="acceptTerms" required />
                  <span>I have confirmed that this user accepted the reseller terms.</span>
                </label>
                <FieldError name="acceptTerms" />
              </>
            )}
          </>
        )}

        {needsSupplier && (
          <>
            <p className="o-sub">A new supplier application stays pending until an administrator reviews it. The user cannot sign in to the supplier area before approval.</p>
            <Field id="ur-org" label="Supplier organisation" name="organizationId">
              <select id="ur-org" name="organizationId" value={organizationId} onChange={(event) => setOrganizationId(event.target.value)}>
                <option value="">Create a new pending application</option>
                {ownedOrganizations.map((org) => <option key={org.id} value={org.id}>{org.name} · {org.status.replace(/_/g, " ")}</option>)}
              </select>
            </Field>
            {needsNewSupplier && (
              <>
                <Field id="ur-business" label="Business name" name="businessName">
                  <input id="ur-business" name="businessName" maxLength={120} />
                </Field>
                <Field id="ur-legal" label="Registered name (optional)" name="legalName">
                  <input id="ur-legal" name="legalName" maxLength={160} />
                </Field>
                <Field id="ur-reg" label="Business registration number (optional)" name="registrationNo">
                  <input id="ur-reg" name="registrationNo" maxLength={60} />
                </Field>
                <Field id="ur-supplier-district" label="District" name="district">
                  <select id="ur-supplier-district" name="district" defaultValue="">
                    <option value="">Choose…</option>
                    {DISTRICTS.map((district) => <option key={district} value={district}>{district}</option>)}
                  </select>
                </Field>
                <Field id="ur-address" label="Business address" name="address">
                  <input id="ur-address" name="address" maxLength={300} />
                </Field>
                <label className="s-check">
                  <input type="checkbox" name="acceptTerms" required />
                  <span>I have confirmed that this user accepted the supplier terms.</span>
                </label>
                <FieldError name="acceptTerms" />
              </>
            )}
          </>
        )}

        {needsApprovedOrganization && (
          <>
            <p className="o-sub">Supplier staff roles can only be assigned to an approved organisation.</p>
            <Field id="ur-staff-org" label="Approved supplier organisation" name="organizationId">
              <select id="ur-staff-org" name="organizationId" value={organizationId} onChange={(event) => setOrganizationId(event.target.value)} required>
                <option value="">Choose…</option>
                {approvedOrganizations.map((org) => <option key={org.id} value={org.id}>{org.name}</option>)}
              </select>
            </Field>
            {!approvedOrganizations.length && <p className="s-field__err" role="alert">There are no approved supplier organisations yet.</p>}
          </>
        )}

        <div><button className="p-btn" type="submit" disabled={needsApprovedOrganization && !approvedOrganizations.length}>Save role</button></div>
      </ActionForm>
    </section>
  );
}
