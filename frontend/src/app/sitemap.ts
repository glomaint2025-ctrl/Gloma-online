import type { MetadataRoute } from "next";
import { eq } from "drizzle-orm";
import { site } from "@/config/site";
import { getDb } from "@/server/db/client";
import { shops } from "@/server/db/schema";

// Built on request from the database (not at build time, when there may be no database).
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const db = await getDb();
  // Gloma Online's own catalogue (/shop) is for signed-in resellers, so only the resellers' shops are listed.
  const liveShops = await db.select({ handle: shops.handle, updatedAt: shops.updatedAt }).from(shops).where(eq(shops.status, "approved"));
  return [
    { url: site.url, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${site.url}/create-shop`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    ...liveShops.map((s) => ({ url: `${site.url}/s/${s.handle}`, lastModified: s.updatedAt, changeFrequency: "weekly" as const, priority: 0.5 })),
  ];
}
