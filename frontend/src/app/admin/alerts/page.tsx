import Link from "next/link";
import { requirePermission } from "@/server/auth/session";
import { actorOf } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { listAlerts, waitingForReview } from "@/server/admin/alerts";
import { markAlertsReadAction } from "@/server/admin/actions";
import { formatLkr } from "@/server/lib/money";
import { ActionForm } from "@/components/admin/ActionForm";
import { fmtDateTime } from "@/components/admin/ui";
import { Icon } from "@/components/ui/Icons";

export const metadata = { title: "Alerts" };

const KIND = { sale: "Sale", price_changed: "Price changed", order_to_approve: "Order to approve" } as const;
const WAITS = { product: "New product", supplier: "New supplier", shop: "New reseller" } as const;
const ICON = { sale: "coins", price_changed: "tag", order_to_approve: "receipt" } as const;
const WAIT_ICON = { product: "box", supplier: "truck", shop: "store" } as const;

/** What waits for a decision, then what resellers sold (with their profit), prices they changed, and orders waiting for approval. */
export default async function Alerts({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const sp = await searchParams;
  const tab = sp.tab === "all" ? "all" : "unread";
  const auth = await requirePermission("orders.read_all", "/admin/alerts");
  const db = await getDb();
  const [rows, waiting] = await Promise.all([listAlerts(db, actorOf(auth), { unreadOnly: tab === "unread" }), waitingForReview(db, actorOf(auth))]);
  const fresh = rows.filter((r) => !r.a.readAt).length;
  return (
    <div className="alp">
      <section className="alp-q" aria-labelledby="al-wait">
        <div className="alp-q__top">
          <span className="alp-q__n" aria-hidden="true">{waiting.length || <Icon id="check" size={30} />}</span>
          <div>
            <h1 id="al-wait">{waiting.length ? "Waiting for you" : "Nothing is waiting"}</h1>
            <p>{waiting.length ? "They can't sell until you approve them." : "New products, suppliers and resellers show here."}</p>
          </div>
        </div>
        {waiting.length > 0 && (
          <ul>
            {waiting.map((w) => (
              <li key={w.kind + w.id} className="alp-k">
                {w.cover
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={`/media/products/${w.cover}-sm.webp`} alt="" width={64} height={64} />
                  : <span className={`alp-ic alp-ic--${w.kind}`}><Icon id={WAIT_ICON[w.kind]} size={28} /></span>}
                <div>
                  <small><span>{WAITS[w.kind]}</span> · <span>{fmtDateTime(w.at)}</span></small>
                  <b translate="no">{w.name}</b>
                  {w.from && <small translate="no">{w.from}</small>}
                </div>
                <Link className="p-btn alp-go" href={w.href} aria-label={`Check ${w.name}`}>Check</Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="alp-s" aria-labelledby="al-sales">
        <div className="alp-s__top">
          <h2 id="al-sales">Orders and sales</h2>
          <nav aria-label="Filter">
            <Link href="/admin/alerts" aria-current={tab === "unread" ? "page" : undefined}><span>New</span>{fresh > 0 && <> {fresh}</>}</Link>
            <Link href="/admin/alerts?tab=all" aria-current={tab === "all" ? "page" : undefined}>All</Link>
          </nav>
        </div>
        {rows.length === 0 ? (
          <div className="alp-none"><span className="alp-ic alp-ic--sale"><Icon id="receipt" size={24} /></span><p>{tab === "unread" ? "No new alerts." : "No alerts yet."}</p></div>
        ) : (
          <ul>
            {rows.map(({ a }) => (
              <li key={a.id} className="alp-t" data-new={!a.readAt || undefined}>
                <span className={`alp-ic alp-ic--${a.kind}`}><Icon id={ICON[a.kind]} size={22} /></span>
                <small><span>{KIND[a.kind]}</span> · <span>{fmtDateTime(a.createdAt)}</span></small>
                <b>{a.title}</b>
                <p className="alp-t__body">{a.body}</p>
                {a.kind === "sale" && a.amountCents !== null && <span className="alp-pf">Reseller profit {formatLkr(a.amountCents)}</span>}
                <div className="alp-t__acts">
                  {a.orderId && <Link href={`/admin/orders/${a.orderId}`}>Open order</Link>}
                  {!a.readAt && (
                    <ActionForm action={markAlertsReadAction} className=""><input type="hidden" name="alertId" value={a.id} /><button type="submit">Mark read</button></ActionForm>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {fresh > 1 && <div className="alp-all"><ActionForm action={markAlertsReadAction} className="" success="Marked as read."><button className="p-btn p-btn--line p-btn--sm" type="submit">Mark all as read</button></ActionForm></div>}
      </section>
    </div>
  );
}
