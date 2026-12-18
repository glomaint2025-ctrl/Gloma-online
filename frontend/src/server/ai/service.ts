/**
 * Phase 9: AI & Automation Intelligence (PDF §18).
 * - Marketing Copy & Product Description Generator (uses Gemini API when GEMINI_API_KEY is set, with smart local templates as fallback)
 * - Trending Products & Reseller Recommendations
 * - Fake COD Order Risk Detection
 * - Supplier Performance Analysis
 * - Stock Demand Forecasting
 */
import { desc, eq, gte, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import {
  fulfilmentGroups, inventoryBalances, orderItems, orders, organizations,
  products, productVariants, warehouses,
} from "../db/schema";

export type CopyChannel = "description" | "facebook" | "tiktok" | "whatsapp";
export type CopyTone = "english" | "singlish" | "sinhala";

export async function generateMarketingCopy(input: {
  productName: string;
  description: string;
  priceLkr: number;
  warranty?: string | null;
  channel: CopyChannel;
  tone: CopyTone;
  shopLink: string;
}): Promise<{ text: string; engine: "gemini" | "template" }> {
  const apiKey = process.env.GEMINI_API_KEY;
  const priceStr = `Rs. ${Math.round(input.priceLkr).toLocaleString("en-LK")}`;

  if (apiKey) {
    try {
      const prompt = [
        `You are an expert Sri Lankan e-commerce copywriter for Gloma Online.`,
        `Write a high-converting ${input.channel} post in ${input.tone} for:`,
        `Product: ${input.productName}`,
        `Price: ${priceStr} (Cash on Delivery available island-wide in Sri Lanka)`,
        input.warranty ? `Warranty: ${input.warranty}` : "",
        `Details: ${input.description}`,
        `Shop link: ${input.shopLink}`,
        `Keep it concise, persuasive, and ready to paste immediately.`,
      ].filter(Boolean).join("\n");

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        },
      );
      if (res.ok) {
        const data = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) return { text, engine: "gemini" };
      }
    } catch {
      // Fall through to deterministic template
    }
  }

  const warrantyLine = input.warranty ? `Warranty: ${input.warranty}` : "Verified supplier quality";
  const summary = input.description.trim() || `High-demand ${input.productName} available for island-wide delivery.`;

  if (input.channel === "whatsapp") {
    if (input.tone === "sinhala") {
      return {
        engine: "template",
        text: `✨ *${input.productName}* ✨\n\n💰 මිල: *${priceStr}*\n🚚 දිවයින පුරා Cash on Delivery (භාණ්ඩ ලැබුණු පසු ගෙවන්න)\n✅ ${warrantyLine}\n\n${summary}\n\n👉 දැන්ම ඇණවුම් කරන්න: ${input.shopLink}\nනැත්නම් ඔයාගේ නම, ලිපිනය සහ දුරකථන අංකය එවන්න!`,
      };
    }
    return {
      engine: "template",
      text: `✨ *${input.productName}* ✨\n\n💰 Price: *${priceStr}*\n🚚 Island-wide Cash on Delivery (Pay when it arrives)\n✅ ${warrantyLine}\n\n${summary}\n\n👉 Order here: ${input.shopLink}\nOr reply with your Name, Address & Phone Number to confirm!`,
    };
  }

  if (input.channel === "tiktok") {
    return {
      engine: "template",
      text: `[HOOK — 0–3s]: Stop scrolling if you've been looking for ${input.productName} in Sri Lanka!\n[DEMO — 3–12s]: Show unboxing + key benefit: ${summary}\n[OFFER — 12–18s]: Only ${priceStr} with island-wide Cash on Delivery (${warrantyLine}).\n[CTA]: Tap the link in bio (${input.shopLink}) or comment "ORDER" now!\n\n#SriLanka #CashOnDelivery #OnlineShoppingLK #GlomaOnline`,
    };
  }

  if (input.channel === "facebook") {
    return {
      engine: "template",
      text: `🔥 ${input.productName} — Now Only ${priceStr}!\n\n${summary}\n\nWhy customers love it:\n✔ Island-wide Cash on Delivery — pay safely at your doorstep\n✔ ${warrantyLine}\n✔ Fast dispatch from verified Sri Lankan stock\n\n🛒 Order online in 30 seconds:\n${input.shopLink}\n\n💬 Comment "INFO" or send us a message to place your order today!`,
    };
  }

  return {
    engine: "template",
    text: `${input.productName}\n\n${summary}\n\nKey highlights:\n• Price: ${priceStr} (Cash on Delivery available across Sri Lanka)\n• ${warrantyLine}\n• Quality-checked before dispatch\n\nOrder directly at: ${input.shopLink}`,
  };
}

/** Top trending & high-margin approved products in stock (PDF §18). */
export async function getTrendingProducts(db: Db) {
  return db
    .select({
      productId: products.id,
      name: products.name,
      slug: products.slug,
      description: products.description,
      warranty: products.warranty,
      companyCents: sql<number>`min(${productVariants.smartCents})::bigint`,
      retailCents: sql<number>`min(${productVariants.recommendedCents})::bigint`,
      availableStock: sql<number>`coalesce(sum(greatest(${inventoryBalances.onHand} - ${inventoryBalances.reserved}, 0)), 0)::int`,
    })
    .from(products)
    .innerJoin(productVariants, eq(productVariants.productId, products.id))
    .leftJoin(inventoryBalances, eq(inventoryBalances.variantId, productVariants.id))
    .leftJoin(warehouses, eq(warehouses.id, inventoryBalances.warehouseId))
    .where(eq(products.status, "approved"))
    .groupBy(products.id)
    .orderBy(desc(sql`coalesce(sum(greatest(${inventoryBalances.onHand} - ${inventoryBalances.reserved}, 0)), 0)`))
    .limit(20);
}

/** Fake COD order risk scoring (0–100) based on historical failed deliveries, phone frequency, COD size, and address quality. */
export async function getFakeOrderRiskReport(db: Db) {
  const recent = await db
    .select({
      id: orders.id,
      reference: orders.reference,
      customerName: orders.customerName,
      customerPhone: orders.customerPhone,
      address: orders.address,
      district: orders.district,
      status: orders.status,
      codAmountCents: orders.codAmountCents,
      placedAt: orders.placedAt,
    })
    .from(orders)
    .orderBy(desc(orders.placedAt))
    .limit(40);

  const phoneStats = await db
    .select({
      phone: orders.customerPhone,
      total: sql<number>`count(*)::int`,
      failed: sql<number>`count(*) filter (where ${orders.status} in ('delivery_failed', 'returning', 'returned', 'cancelled'))::int`,
    })
    .from(orders)
    .groupBy(orders.customerPhone);

  const byPhone = new Map(phoneStats.map((p) => [p.phone, p]));

  return recent.map((o) => {
    let score = 10;
    const reasons: string[] = [];
    const history = byPhone.get(o.customerPhone);

    if (history && history.failed >= 2) {
      score += 45;
      reasons.push(`${history.failed} previous failed/cancelled orders on this phone`);
    } else if (history && history.failed === 1) {
      score += 20;
      reasons.push("1 previous failed/cancelled order on this phone");
    }

    if (o.codAmountCents >= 2_500_000) {
      score += 25;
      reasons.push("High COD amount (≥ Rs. 25,000) — call to confirm");
    } else if (o.codAmountCents >= 1_200_000) {
      score += 12;
      reasons.push("Above-average COD amount (≥ Rs. 12,000)");
    }

    if (o.address.trim().length < 15) {
      score += 20;
      reasons.push("Short/incomplete delivery address");
    }

    if (history && history.total >= 4 && history.failed === 0) {
      score = Math.max(5, score - 10);
      reasons.push("Repeat customer with clean history");
    }

    score = Math.min(100, score);
    const level: "low" | "medium" | "high" = score >= 60 ? "high" : score >= 35 ? "medium" : "low";
    return { ...o, score, level, reasons };
  });
}

/** Supplier performance metrics: parcel counts, delivery success %, return/failure %. */
export async function getSupplierPerformance(db: Db) {
  return db
    .select({
      organizationId: organizations.id,
      name: organizations.name,
      totalParcels: sql<number>`count(${fulfilmentGroups.id})::int`,
      delivered: sql<number>`count(${fulfilmentGroups.id}) filter (where ${fulfilmentGroups.status} = 'delivered')::int`,
      failed: sql<number>`count(${fulfilmentGroups.id}) filter (where ${fulfilmentGroups.status} in ('delivery_failed', 'returning'))::int`,
    })
    .from(organizations)
    .leftJoin(fulfilmentGroups, eq(fulfilmentGroups.organizationId, organizations.id))
    .groupBy(organizations.id)
    .orderBy(desc(sql`count(${fulfilmentGroups.id})`))
    .limit(25);
}

/** Stock demand forecasting: 30-day sales rate vs available stock → estimated days left. */
export async function getStockDemandForecast(db: Db) {
  const since = new Date(Date.now() - 30 * 86_400_000);
  const [stocks, sales30d] = await Promise.all([
    db
      .select({
        variantId: productVariants.id,
        sku: productVariants.sku,
        productName: products.name,
        available: sql<number>`coalesce(sum(greatest(${inventoryBalances.onHand} - ${inventoryBalances.reserved}, 0)), 0)::int`,
      })
      .from(productVariants)
      .innerJoin(products, eq(products.id, productVariants.productId))
      .leftJoin(inventoryBalances, eq(inventoryBalances.variantId, productVariants.id))
      .where(eq(products.status, "approved"))
      .groupBy(productVariants.id, products.name)
      .limit(40),
    db
      .select({
        variantId: orderItems.variantId,
        sold30d: sql<number>`coalesce(sum(${orderItems.qty}), 0)::int`,
      })
      .from(orderItems)
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(gte(orders.placedAt, since))
      .groupBy(orderItems.variantId),
  ]);

  const soldMap = new Map(sales30d.map((s) => [s.variantId, Number(s.sold30d)]));
  return stocks
    .map((s) => {
      const sold30 = soldMap.get(s.variantId) ?? 0;
      const dailyRate = sold30 / 30;
      const daysLeft = dailyRate > 0 ? Math.round(s.available / dailyRate) : null;
      return { ...s, sold30d: sold30, daysLeft };
    })
    .sort((a, b) => (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999));
}
