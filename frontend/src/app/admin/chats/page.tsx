import Link from "next/link";
import { requirePermission } from "@/server/auth/session";
import { actorOf } from "@/server/auth/guard";
import { hasPermission } from "@/server/auth/rbac";
import { getDb } from "@/server/db/client";
import { staffChat, staffChats } from "@/server/support/chat";
import AutoRefresh from "@/components/chat/AutoRefresh";
import ChatThread from "@/components/chat/ChatThread";
import { Icon } from "@/components/ui/Icons";
import { Empty, fmtDateTime } from "@/components/admin/ui";

export const metadata = { title: "Reseller messages" };

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => [...w][0]).join("").toUpperCase();

/** Resellers' questions about products: the conversations on the left, the open one on the right (phones show one at a time). */
export default async function AdminChats({ searchParams }: { searchParams: Promise<{ chat?: string }> }) {
  const { chat: id = "" } = await searchParams;
  const auth = await requirePermission("orders.support", "/admin/chats");
  const db = await getDb(), actor = actorOf(auth);
  const open = /^[0-9a-f-]{36}$/.test(id) ? await staffChat(db, actor, id) : null; // first, so the list shows it as read
  const rows = await staffChats(db, actor);
  return (
    <div className="ac" data-open={open ? "" : undefined}>
      <AutoRefresh seconds={20} />
      <section className="ac__list" aria-labelledby="ac-h">
        <h1 id="ac-h">Reseller messages</h1>
        {rows.length === 0 ? <Empty>No messages yet.</Empty> : (
          <ul className="cl">
            {rows.map((r) => (
              <li key={r.id}>
                <Link className="cl__row" href={`/admin/chats?chat=${r.id}`} aria-current={r.id === open?.chat.id ? "page" : undefined}>
                  <span className="cl__av" translate="no">{initials(r.shop)}</span>
                  <span className="cl__t"><b translate="no">{r.shop}</b><small translate="no">{r.product}</small><small>{r.lastFromStaff && <><span>You</span>: </>}<span translate="no">{r.lastText}</span></small></span>
                  <span className="cl__e"><small translate="no">{fmtDateTime(r.lastAt).replace(/ \d{4},/, ",")}</small>{r.unread > 0 && <i>{r.unread}</i>}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="ac__main" aria-label="Conversation">
        {!open ? <p className="ac__pick"><Icon id="chat" size={34} /><span>Choose a conversation</span></p> : (
          <>
            <header className="ac__head">
              <Link className="ac__back" href="/admin/chats" aria-label="All conversations"><Icon id="arrowLeft" size={20} /></Link>
              <span className="cl__av" translate="no">{initials(open.chat.shop)}</span>
              <div><b translate="no">{open.chat.shop}</b><small>Reseller</small></div>
              {hasPermission(auth.grants, "sellers.review") && <Link className="p-btn p-btn--sm" href={`/admin/sellers/${open.chat.shopId}`}>Open reseller</Link>}
            </header>
            <div className="ac__about">
              {open.chat.cover && <img src={`/media/products/${open.chat.cover}-sm.webp`} alt="" width={46} height={46} />}
              <div>{hasPermission(auth.grants, "products.review") ? <Link href={`/admin/products/${open.chat.productId}`} translate="no">{open.chat.product}</Link> : <b translate="no">{open.chat.product}</b>}<small>They are asking about this product</small></div>
            </div>
            <ChatThread key={open.chat.id} to={{ chat: open.chat.id }} start={open.lines} />
          </>
        )}
      </section>
    </div>
  );
}
