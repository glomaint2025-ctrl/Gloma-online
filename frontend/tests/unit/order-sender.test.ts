import { describe, expect, it } from "vitest";
import { manualSchema } from "@/server/orders/validation";

const order = { customerName: "Kamal Perera", customerPhone: "0771234567", customerPhone2: "", address: "12 Temple Road", city: "Kandy", district: "Kandy", postalCode: "", deliveryInstructions: "", channel: "whatsapp", sellerNote: "", idempotencyKey: "abcdefghijklmnop1234" };

describe("sender on a manual order", () => {
  it("can be left empty", () => {
    expect(manualSchema.parse({ ...order, senderName: " ", senderPhone: "", senderAddress: "" })).toMatchObject({ senderName: null, senderPhone: null, senderAddress: null });
    expect(manualSchema.parse(order)).toMatchObject({ senderName: null, senderPhone: null, senderAddress: null });
  });
  it("is cleaned when given, and a wrong phone number is refused", () => {
    expect(manualSchema.parse({ ...order, senderName: " Nimal ", senderPhone: "+94 71 987 6543" })).toMatchObject({ senderName: "Nimal", senderPhone: "0719876543" });
    expect(manualSchema.safeParse({ ...order, senderPhone: "123" }).error?.issues[0].path).toEqual(["senderPhone"]);
  });
});
