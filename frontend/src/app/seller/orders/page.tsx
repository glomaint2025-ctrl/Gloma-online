import type { Metadata } from "next";
import Link from "next/link";
import LiveFilter from "@/components/admin/LiveFilter";
import { Icon } from "@/components/ui/Icons";
import { OrderPill } from "@/components/orders/Pills";
import { sellerContext } from "@/server/auth/current";
import { orderPhotos } from "@/server/orders/photos";
import { sellerOrders, type OrderTab } from "@/server/orders/service";
import { CHANNEL_LABEL, type Channel } from "@/server/orders/machine";
import { formatLkr } from "@/server/lib/money";

export const metadata: Metadata = { title: "Orders" };

const TABS: { key: OrderTab; label: string }[] = [
  { key: "all", label: "All orders" }, { key: "confirm", label: "Awaiting approval" }, { key: "active", label: "In progress" }, { key: "dispatched", label: "On the way" },
  { key: "delivered", label: "Delivered" }, { key: "problems", label: "Delivery problems" }, { key: "cancelled", label: "Cancelled" },
];
/** How far along an order is, out of 4: approved, packed, sent, delivered. */
const stepOf = (s: string) => (["delivered", "completed"].includes(s) ? 4 : ["dispatched", "in_transit", "out_for_delivery", "delivery_failed", "return_requested", "returning", "returned", "refunded"].includes(s) ? 3 : ["confirmed", "stock_reserved", "processing", "packed", "ready_for_dispatch"].includes(s) ? 2 : 1);
const BAD = ["out_of_stock", "delivery_failed", "return_requested", "returning", "returned", "refunded"];
const when = (d: Date) => d.toLocaleString("en-GB", { timeZone: "Asia/Colombo", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const sp = await searchParams;
  const { actor, shop, db } = await sellerContext();
  if (!shop) return <div className="d-card"><div className="s-empty"><h2>No shop yet</h2><p>Your account has no shop. Contact Gloma Online.</p></div></div>;
  const tab = TABS.find((t) => t.key === sp.tab)?.key ?? "all";
  const { list, counts } = await sellerOrders(db, actor, shop.id, { tab, q: sp.q });
  const qs = (t: OrderTab) => `/seller/orders?tab=${t}${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}`;

  const earn = list.filter(({ o }) => o.status !== "cancelled").reduce((t, { f }) => t + (f.sellerEstimatedCents ?? 0), 0);
  const photos = await orderPhotos(db, list.map(({ o }) => o.id));
  const canAdd = shop.status === "approved";

  return (
    <div className="rh-orders">
      <div className="rh-ph">
        <h1>Orders</h1>
        {canAdd && <Link className="rh-btn rh-btn--gold" href="/seller/orders/new"><Icon id="plus" size={18} /> New order</Link>}
      </div>

      <nav className="rh-stops" aria-label="Order lists">
        {TABS.map((t) => (
          <Link key={t.key} href={qs(t.key)} scroll={false} aria-current={t.key === tab ? "page" : undefined} data-alert={(t.key === "problems" && counts.problems > 0) || undefined}>
            <b className="rh-num">{counts[t.key]}</b>{t.label}
          </Link>
        ))}
      </nav>
      <LiveFilter action="/seller/orders" label="Search orders" className="rh-find">
        <input type="hidden" name="tab" value={tab} />
        <label className="gx-search"><Icon id="search" size={18} /><span className="sr-only">Search orders</span><input name="q" type="search" defaultValue={sp.q ?? ""} placeholder="Order number, customer name or phone" /></label>
      </LiveFilter>

      {list.length === 0 ? (
        <div className="ol-empty">
          <span className="ol-empty__art" aria-hidden="true"><i><Icon id="bag" size={26} /></i><i><Icon id="truck" size={22} /></i><i><Icon id="check" size={20} /></i></span>
          <h2>{counts.all === 0 ? "No orders yet" : sp.q ? `Nothing matches “${sp.q}”` : "Nothing in this list"}</h2>
          <p>{counts.all === 0 ? "When a customer orders from your shop link it appears here. You can also add an order you took on WhatsApp, Facebook or by phone." : "Try another list, or search by order number, name or phone."}</p>
          {counts.all === 0 ? (
            <div className="ol-empty__acts">
              {canAdd && <Link className="s-btn s-btn--ink" href="/seller/orders/new"><Icon id="plus" size={16} /> Add an order</Link>}
              <Link className="s-btn s-btn--line" href="/seller/shop"><Icon id="share" size={16} /> Share your shop</Link>
            </div>
          ) : <div className="ol-empty__acts"><Link className="s-btn s-btn--line" href="/seller/orders">Show all orders</Link></div>}
        </div>
      ) : (
        <ul className="rh-olist">
          {list.map(({ o, f, items }) => {
            const step = stepOf(o.status), bad = BAD.includes(o.status), off = o.status === "cancelled";
            return (
              <li key={o.id}>
                <details className="rh-oc" name="order">
                  <summary>
                    {photos.has(o.id) ? <img src={`/media/products/${photos.get(o.id)}-sm.webp`} alt="" width={76} height={76} loading="lazy" /> : <span className="rh-ph0"><Icon id="box" size={24} /></span>}
                    <span className="rh-oc__who"><b>{o.customerName}</b><small>{items[0]?.qty} × {items[0]?.name}{items.length > 1 && ` and ${items.length - 1} more`}</small></span>
                    <span className="rh-oc__st"><OrderPill status={o.status} />{!off && <span className="rh-prog" data-bad={bad || undefined} aria-hidden="true">{[1, 2, 3, 4].map((k) => <i key={k} data-on={k <= step || undefined} />)}</span>}</span>
                    <span className="rh-r"><b>{formatLkr(o.totalCents)}</b><small className={off ? undefined : "rh-earn"}>{off ? "No earnings" : `You earn ${formatLkr(f.sellerEstimatedCents)}`}</small></span>
                    <span className="rh-oc__chev"><Icon id="chevron" size={18} /></span>
                  </summary>
                  <div className="rh-oc__more">
                    <dl>
                      <div><dt>Order</dt><dd>{o.reference}</dd></div>
                      <div><dt>Placed</dt><dd>{when(o.placedAt)}</dd></div>
                      <div><dt>Deliver to</dt><dd>{o.city}, {o.district}</dd></div>
                      <div><dt>Came from</dt><dd>{CHANNEL_LABEL[o.channel as Channel]}</dd></div>
                    </dl>
                    <Link className="rh-btn rh-btn--ink rh-btn--sm" href={`/seller/orders/${o.id}`} aria-label={`Open order ${o.reference}`}>Open order</Link>
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}
      {earn > 0 && <p className="rh-sum">Est. earnings in this list <b>{formatLkr(earn)}</b></p>}
      <p className="lp-foot">Est. earnings = your price − Company price − delivery cost, as worked out when the order was placed.</p>
    </div>
  );
}
