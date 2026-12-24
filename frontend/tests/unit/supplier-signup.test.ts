import { beforeEach, describe, expect, it, vi } from "vitest";

const register = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error(`redirect:${to}`); }, unstable_rethrow: () => {} }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/server/db/client", () => ({ getDb: async () => ({}) }));
vi.mock("@/server/auth/session", () => ({ requestCtx: async () => ({}), getAuth: async () => null }));
vi.mock("@/server/supplier/service", () => ({ registerSupplier: register }));

import { registerSupplierAction } from "@/server/supplier/actions";

/** Exactly the fields the sign-up form sends: no "fulfilment", which is chosen later. */
const form = (over: Record<string, string> = {}) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries({
    businessName: "Test Biz", legalName: "", registrationNo: "", district: "Kandy", address: "1 Road, Kandy",
    bankName: "Commercial Bank", branchName: "Kandy", accountName: "A B", accountNumber: "8001234567", accountNumberAgain: "8001234567",
    fullName: "Owner Test", phone: "0771234567", email: "new@example.test", password: "1234", acceptTerms: "on", ...over,
  })) fd.set(k, v);
  return fd;
};

describe("supplier sign-up form", () => {
  beforeEach(() => register.mockReset());
  it("creates the account from what the form sends, with any password", async () => {
    await expect(registerSupplierAction({}, form())).rejects.toThrow("redirect:/verify-email");
    expect(register).toHaveBeenCalledOnce();
  });
  it("only refuses an empty password", async () => {
    expect((await registerSupplierAction({}, form({ password: "" }))).fields).toEqual({ password: "Enter a password." });
    expect(register).not.toHaveBeenCalled();
  });
});
