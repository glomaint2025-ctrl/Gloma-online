import Link from "next/link";
import { requirePermission } from "@/server/auth/session";
import { actorOf } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { listAlerts, waitingForReview } from "@/server/admin/alerts";
import { markAlertsReadAction } from "@/server/admin/actions";
import { formatLkr } from "@/server/lib/money";
import { ActionForm } from "@/components/admin/ActionForm";
import { Empty, fmtDateTime, PageHead, Tabs } from "@/components/admin/ui";

export const metadata = { title: "Alerts" };

const KIND = { sale: "Sale", price_changed: "Price changed", order_to_approve: "Order to approve" } as const;
const WAITS = { product: "New product", supplier: "New supplier", shop: "New reseller" } as const;

/** What waits for a decision, then what resellers sold (with their profit), prices they changed, and orders waiting for approval. */
export default async function Alerts({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const sp = await searchParams;
  const tab = sp.tab === "all" ? "all" : "unread";
  const auth = await requirePermission("orders.read_all", "/admin/alerts");
  const db = await getDb();
  const [rows, waiting] = await Promise.all([listAlerts(db, actorOf(auth), { unreadOnly: tab === "unread" }), waitingForReview(db, actorOf(auth))]);
  return (
    <>
      <PageHead kicker="Admin" title="Alerts" lead="New products, suppliers, resellers and orders that need you, and every reseller sale."
        actions={rows.some((r) => !r.a.readAt) ? (
          <ActionForm action={markAlertsReadAction} className="" success="Marked as read."><button className="p-btn p-btn--line" type="submit">Mark all as read</button></ActionForm>
        ) : undefined} />
      {waiting.length > 0 && (
        <section aria-labelledby="al-wait">
          <h2 id="al-wait" className="al-h">Waiting for your review</h2>
          <ul className="al-list">
            {waiting.map((w) => (
              <li key={w.kind + w.id} className="al al--order_to_approve">
                <div className="al__head"><span className="al__kind">{WAITS[w.kind]}</span><span className="o-sub">{fmtDateTime(w.at)}</span></div>
                <p className="al__title">{w.name}</p>
                {w.from && <p className="al__body">{w.from}</p>}
                <div className="o-acts"><Link className="p-btn p-btn--sm" href={w.href}>Check the details</Link></div>
              </li>
            ))}
          </ul>
          <h2 className="al-h">Orders and sales</h2>
        </section>
      )}
      <Tabs current={tab} items={[{ key: "unread", label: "New", href: "/admin/alerts" }, { key: "all", label: "All", href: "/admin/alerts?tab=all" }]} />
      {rows.length === 0 ? <Empty>{tab === "unread" ? "No new alerts." : "No alerts yet."}</Empty> : (
        <ul className="al-list">
          {rows.map(({ a }) => (
            <li key={a.id} className={`al al--${a.kind}${a.readAt ? "" : " al--new"}`}>
              <div className="al__head">
                <span className="al__kind">{KIND[a.kind]}</span>
                <span className="o-sub">{fmtDateTime(a.createdAt)}</span>
              </div>
              <p className="al__title">{a.title}</p>
              <p className="al__body">{a.body}</p>
              <div className="o-acts">
                {a.orderId && <Link className="p-btn p-btn--sm" href={`/admin/orders/${a.orderId}`}>Open order</Link>}
                {a.kind === "sale" && a.amountCents !== null && <span className="al__profit">Reseller profit {formatLkr(a.amountCents)}</span>}
                {!a.readAt && (
                  <ActionForm action={markAlertsReadAction} className=""><input type="hidden" name="alertId" value={a.id} /><button className="p-btn p-btn--line p-btn--sm" type="submit">Mark read</button></ActionForm>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
