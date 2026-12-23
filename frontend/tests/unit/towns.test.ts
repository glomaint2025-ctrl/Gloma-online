import { expect, it } from "vitest";
import { DISTRICTS } from "@/store/districts";
import { TOWNS } from "@/store/towns";

it("suggests towns in every district, each town once", () => {
  expect(new Set(TOWNS.map((t) => t.district))).toEqual(new Set(DISTRICTS));
  expect(new Set(TOWNS.map((t) => t.town)).size).toBe(TOWNS.length);
});
