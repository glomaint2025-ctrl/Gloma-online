"use server";

import { requirePermission } from "../auth/session";
import { sellerShops } from "../auth/current";
import { appUrl } from "../env";
import { generateMarketingCopy, type CopyChannel, type CopyTone } from "./service";

export type AiCopyState = { text?: string; engine?: "gemini" | "template"; error?: string };

export async function generateCopyAction(_: AiCopyState, fd: FormData): Promise<AiCopyState> {
  const auth = await requirePermission("seller.access", "/seller/ai");
  const [shop] = await sellerShops(auth);
  const productName = String(fd.get("productName") ?? "").trim();
  const slug = String(fd.get("slug") ?? "").trim();
  const description = String(fd.get("description") ?? "").trim();
  const warranty = String(fd.get("warranty") ?? "").trim() || null;
  const priceLkr = Number(fd.get("priceLkr") ?? 0);
  const channel = String(fd.get("channel") ?? "facebook") as CopyChannel;
  const tone = String(fd.get("tone") ?? "english") as CopyTone;

  if (!productName) return { error: "Select or enter a product name." };
  if (!Number.isFinite(priceLkr) || priceLkr <= 0) return { error: "Enter a valid selling price (LKR)." };

  const base = appUrl();
  const shopLink = shop && slug ? `${base}/s/${shop.handle}/${slug}` : shop ? `${base}/s/${shop.handle}` : `${base}/shop`;
  const res = await generateMarketingCopy({ productName, description, priceLkr, warranty, channel, tone, shopLink });
  return { text: res.text, engine: res.engine };
}
