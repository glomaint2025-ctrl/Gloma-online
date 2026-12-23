import { describe, expect, it } from "vitest";
import { bankSchema } from "@/server/auth/validation";

const bank = { bankName: "Bank of Ceylon", branchName: "Kandy", accountName: "N Perera", accountNumber: "8001 2345 67" };

describe("account number typed twice", () => {
  it("accepts the same number, with or without spaces, and doesn't pass the second one on", () => {
    expect(bankSchema.parse({ ...bank, accountNumberAgain: "8001234567" })).toEqual({ ...bank, accountNumber: "8001234567" });
  });
  it("refuses a different or missing second number", () => {
    for (const again of ["8001234576", ""]) expect(bankSchema.safeParse({ ...bank, accountNumberAgain: again }).error?.issues[0].path).toEqual(["accountNumberAgain"]);
  });
});
