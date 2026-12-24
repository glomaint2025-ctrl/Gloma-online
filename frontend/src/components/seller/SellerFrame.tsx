import "@/styles/store.css";
import "@/styles/reseller.css";
import { and, eq, inArray, sql } from "drizzle-orm";
import SellerShell from "@/components/seller/SellerShell";
import type { getAuth } from "@/server/auth/session";
import { sellerShops } from "@/server/auth/current";
import { getDb } from "@/server/db/client";
import { orders } from "@/server/db/schema";
import { shopUnreadChats } from "@/server/support/chat";
import { StoreProvider } from "@/store/state";

type Auth = NonNullable<Awaited<ReturnType<typeof getAuth>>>;

/** The reseller hub around a page: its menu, the shop's name and logo, and how many orders await approval. */
export default async function SellerFrame({ auth, children }: { auth: Auth; children: React.ReactNode }) {
  const [shop] = await sellerShops(auth);
  const db = await getDb();
  const unread = shop ? await shopUnreadChats(db, shop.id) : 0;
  const [{ n }] = shop
    ? await db.select({ n: sql<number>`count(*)::int` }).from(orders).where(and(eq(orders.shopId, shop.id), inArray(orders.status, ["pending_confirmation", "out_of_stock"])))
    : [{ n: 0 }];
  return (
    <StoreProvider>
      <SellerShell account={{ name: auth.user.fullName, email: auth.user.email, shop: shop ? { name: shop.name, handle: shop.handle, status: shop.status, logo: shop.logoKey ? `/media/shops/${shop.id}/logo?v=${shop.updatedAt.getTime()}` : null, color: shop.brandColor } : null, toConfirm: n, unread }}>
        {children}
      </SellerShell>
    </StoreProvider>
  );
}
