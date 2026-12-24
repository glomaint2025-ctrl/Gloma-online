"use server";

import { getDb } from "../db/client";
import { requestCtx } from "../auth/session";
import { attempt, currentActor } from "../auth/guard";
import { answerReseller, askGloma, type ChatLine } from "./chat";

const UUID = /^[0-9a-f-]{36}$/;

/** Sends one chat message: a reseller about a product, or staff in a conversation. Returns the conversation as it is now. */
export async function sendChatAction(to: { product: string } | { chat: string }, text: string): Promise<{ error?: string; lines?: ChatLine[] }> {
  let lines: ChatLine[] | undefined;
  const r = await attempt(async () => {
    const db = await getDb(), ctx = await requestCtx(), body = String(text ?? "");
    if ("chat" in to) {
      if (!UUID.test(String(to.chat))) return { error: "Conversation not found." };
      lines = await answerReseller(db, await currentActor("orders.support"), to.chat, body, ctx);
    } else {
      if (!UUID.test(String(to.product))) return { error: "Product not found." };
      const actor = await currentActor("seller.access");
      const shopId = actor.grants.find((g) => g.role === "seller" && g.shopId)?.shopId;
      if (!shopId) return { error: "You need a shop to do that." };
      lines = await askGloma(db, actor, shopId, to.product, body, ctx);
    }
  });
  return { error: r.error, lines };
}
