import { describe, expect, it } from "vitest";
import { adminDashboardFor, adminNavigationFor } from "@/server/admin/access";
import type { Grant } from "@/server/auth/rbac";

const grant = (role: Grant["role"]): Grant => ({ role, organizationId: null, shopId: null });

describe("admin role experience", () => {
  it("chooses platform, finance, or support overview content by role", () => {
    expect(adminDashboardFor([grant("platform_admin")])).toBe("platform");
    expect(adminDashboardFor([grant("finance_officer")])).toBe("finance");
    expect(adminDashboardFor([grant("support_officer")])).toBe("support");
    const platformLinks = adminNavigationFor([grant("platform_admin")], { alerts: 3, toApprove: 2 }).map((item) => item.href);
    expect(platformLinks).toContain("/admin/ai");
    expect(platformLinks).toContain("/admin/suppliers");
  });

  it("shows finance navigation without platform review and support operations links", () => {
    const links = adminNavigationFor([grant("finance_officer")], { alerts: 3, toApprove: 2 }).map((item) => item.href);
    expect(links).toContain("/admin/payouts");
    expect(links).toContain("/admin/audit-logs");
    expect(links).not.toContain("/admin/suppliers");
    expect(links).not.toContain("/admin/products");
    expect(links).not.toContain("/admin/orders");
    expect(links).not.toContain("/admin/returns");
    expect(links).not.toContain("/admin/ai");
  });

  it("shows support operations and user links without finance or platform review links", () => {
    const links = adminNavigationFor([grant("support_officer")], { alerts: 3, toApprove: 2 }).map((item) => item.href);
    expect(links).toContain("/admin/orders");
    expect(links).toContain("/admin/returns");
    expect(links).toContain("/admin/users");
    expect(links).not.toContain("/admin/payouts");
    expect(links).not.toContain("/admin/suppliers");
    expect(links).not.toContain("/admin/audit-logs");
    expect(links).not.toContain("/admin/ai");
  });
});
