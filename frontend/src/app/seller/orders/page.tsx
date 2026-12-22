import type { Metadata } from "next";
import Link from "next/link";
import LiveFilter from "@/components/admin/LiveFilter";
import { Icon } from "@/components/ui/Icons";
import { OrderPill } from "@/components/orders/Pills";
import { sellerContext } from "@/server/auth/current";
import { sellerOrders, type OrderTab } from "@/server/orders/service";
import { CHANNEL_LABEL, type Channel } from "@/server/orders/machine";
import { formatLkr } from "@/server/lib/money";

export const metadata: Metadata = { title: "Orders" };

const TABS: { key: OrderTab; label: string; ic: string }[] = [
  { key: "all", label: "All", ic: "grid" }, { key: "confirm", label: "Awaiting approval", ic: "clock" }, { key: "active", label: "In progress", ic: "box" },
  { key: "dispatched", label: "On the way", ic: "truck" }, { key: "problems", label: "Delivery problems", ic: "shield" }, { key: "delivered", label: "Delivered", ic: "check" },
  { key: "cancelled", label: "Cancelled", ic: "close" },
];
const when = (d: Date) => d.toLocaleString("en-GB", { timeZone: "Asia/Colombo", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const sp = await searchParams;
  const { actor, shop, db } = await sellerContext();
  if (!shop) return <div className="d-card"><div className="s-empty"><h2>No shop yet</h2><p>Your account has no shop. Contact Gloma Online.</p></div></div>;
  const tab = TABS.find((t) => t.key === sp.tab)?.key ?? "all";
  const { list, counts } = await sellerOrders(db, actor, shop.id, { tab, q: sp.q });
  const qs = (t: OrderTab) => `/seller/orders?tab=${t}${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}`;

  const live = list.filter(({ o }) => o.status !== "cancelled");
  const earn = live.reduce((t, { f }) => t + (f.sellerEstimatedCents ?? 0), 0);
  const stats = [
    { label: "Awaiting approval", n: counts.confirm, ic: "clock", tab: "confirm" as OrderTab },
    { label: "On the way", n: counts.dispatched, ic: "truck", tab: "dispatched" as OrderTab },
    { label: "Delivered", n: counts.delivered, ic: "check", tab: "delivered" as OrderTab },
  ];
  const canAdd = shop.status === "approved";

  return (
    <div className="ol">
      <section className="ol-hero" aria-labelledby="ol-title">
        <div className="ol-hero__txt">
          <p className="ol-kick"><Icon id="truck" size={15} /> {counts.all} order{counts.all === 1 ? "" : "s"}{counts.confirm ? ` · ${counts.confirm} awaiting approval` : ""}</p>
          <h1 id="ol-title">Orders</h1>
          <p>Orders from your shop and the ones you add yourself. Gloma Online checks every order, then it is packed and sent to the courier.</p>
          {canAdd && <Link className="ol-new" href="/seller/orders/new"><span><Icon id="plus" size={16} /></span> New order</Link>}
        </div>
        <ul className="ol-stats">
          {stats.map((x) => (
            <li key={x.label}><Link href={qs(x.tab)}><span className="ol-stats__ic"><Icon id={x.ic} size={18} /></span><b>{x.n}</b><small>{x.label}</small></Link></li>
          ))}
          <li className="ol-stats__earn"><div><span className="ol-stats__ic"><Icon id="wallet" size={18} /></span><b>{formatLkr(earn)}</b><small>Est. earnings{tab !== "all" ? " (this list)" : ""}</small></div></li>
        </ul>
      </section>

      <div className="ol-bar">
        <nav className="ol-tabs" aria-label="Order lists">
          {TABS.map((t) => (
            <Link key={t.key} href={qs(t.key)} aria-current={t.key === tab ? "page" : undefined} data-alert={t.key === "problems" && counts.problems > 0}>
              <Icon id={t.ic} size={15} />{t.label}<span className="ol-tabs__n">{counts[t.key]}</span>
            </Link>
          ))}
        </nav>
        <LiveFilter action="/seller/orders" label="Search orders" className="ol-search">
          <input type="hidden" name="tab" value={tab} />
          <label className="gx-search"><Icon id="search" size={18} /><span className="sr-only">Search orders</span><input name="q" type="search" defaultValue={sp.q ?? ""} placeholder="Order number, customer name or phone" /></label>
        </LiveFilter>
      </div>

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
        <ul className="ol-list">
          {list.map(({ o, f, items }, i) => (
            <li key={o.id} style={{ ["--i" as string]: Math.min(i, 12) }}>
              <Link className="ol-row" href={`/seller/orders/${o.id}`}>
                <span className="ol-row__av" aria-hidden="true">{(o.customerName || "?").slice(0, 1).toUpperCase()}</span>
                <span className="ol-row__who"><b>{o.customerName}</b><small>{o.city}, {o.district}</small></span>
                <span className="ol-row__what"><b>{items[0]?.qty} × {items[0]?.name}</b><small>{items.length > 1 ? `and ${items.length - 1} more · ` : ""}{o.reference} · {when(o.placedAt)} · {CHANNEL_LABEL[o.channel as Channel]}</small></span>
                <span className="ol-row__money"><b>{formatLkr(o.totalCents)}</b><small className={o.status === "cancelled" ? "" : "up"}>{o.status === "cancelled" ? "No earnings" : `You earn ${formatLkr(f.sellerEstimatedCents)}`}</small></span>
                <span className="ol-row__st"><OrderPill status={o.status} /></span>
                <span className="ol-row__go" aria-hidden="true"><Icon id="arrowLeft" size={16} /></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="lp-foot">Est. earnings = your price − Company price − delivery cost, as worked out when the order was placed.</p>
    </div>
  );
}
