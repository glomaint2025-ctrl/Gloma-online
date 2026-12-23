import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { sharedPart } from "@/server/marketplace/pages";

it("drops words that were copied onto the end of a shop link", () => {
  expect(sharedPart("tharaka-store%20Tharaka%20Store%20on%20Gloma%20Online")).toBe("tharaka-store");
  expect(sharedPart("tharaka-store Tharaka Store")).toBe("tharaka-store");
  expect(sharedPart("tharaka-store")).toBeNull();
  expect(sharedPart("%E0%A4%A")).toBeNull();
});
