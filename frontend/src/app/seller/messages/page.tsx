import Link from "next/link";
import { sellerContext } from "@/server/auth/current";
import { shopChats } from "@/server/support/chat";
import { ChatList } from "@/components/chat/AskGloma";
import AutoRefresh from "@/components/chat/AutoRefresh";
import { Empty, fmtDateTime, PageHead } from "@/components/admin/ui";

export const metadata = { title: "Messages" };

/** The reseller's conversations with Gloma Online, one per product. */
export default async function SellerMessages() {
  const { actor, shop, db } = await sellerContext();
  const rows = shop ? await shopChats(db, actor, shop.id) : [];
  return (
    <>
      <PageHead kicker="Reseller" title="Messages" lead="Your questions to Gloma Online and the answers." />
      <AutoRefresh seconds={20} />
      {rows.length === 0 ? <Empty>No messages yet. Open a product and press “Ask Gloma Online”. <Link href="/shop" style={{ textDecoration: "underline" }}>Find products</Link></Empty> : (
        <ChatList items={rows.map((r) => ({
          id: r.productId, name: r.name, href: r.onSale ? `/shop/${r.slug}` : null, photo: r.cover ? `/media/products/${r.cover}-sm.webp` : null,
          last: r.lastText, fromStaff: r.lastFromStaff, at: fmtDateTime(r.lastAt), unread: r.unread,
        }))} />
      )}
    </>
  );
}
