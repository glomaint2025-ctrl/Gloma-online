import Link from "next/link";
import { and, desc, eq, gte, isNull, sql } from "drizzle-orm";
import { requirePermission } from "@/server/auth/session";
import { sellerShops } from "@/server/auth/current";
import { getDb } from "@/server/db/client";
import { orderFinancials, orderItems, orders, shopListings, shops } from "@/server/db/schema";
import { getAccountBalances } from "@/server/finance/service";
import { site } from "@/config/site";
import { Icon } from "@/components/ui/Icons";
import CountUp from "@/components/seller/CountUp";
import CopyLink from "@/components/seller/CopyLink";

export const dynamic = "force-dynamic";

const fmt = (cents: number) => `Rs ${Math.round(cents / 100).toLocaleString("en-LK")}`;

const STATUS: Record<string, [string, "wait" | "go" | "ok" | "bad"]> = {
  draft: ["Draft", "wait"], pending_confirmation: ["To confirm", "wait"], confirmed: ["Confirmed", "go"], on_hold: ["On hold", "wait"], out_of_stock: ["Out of stock", "bad"],
  stock_reserved: ["Preparing", "go"], processing: ["Preparing", "go"], packed: ["Packed", "go"], ready_for_dispatch: ["Ready to send", "go"],
  dispatched: ["Sent", "go"], in_transit: ["On the way", "go"], out_for_delivery: ["Out for delivery", "go"], delivered: ["Delivered", "ok"], completed: ["Completed", "ok"],
  cancelled: ["Cancelled", "bad"], delivery_failed: ["Delivery failed", "bad"], return_requested: ["Return asked", "bad"], returning: ["Returning", "bad"], returned: ["Returned", "bad"], refunded: ["Refunded", "bad"],
};
const ago = (d: Date) => {
  const m = Math.round((Date.now() - d.getTime()) / 6e4);
  if (m < 60) return m <= 1 ? "just now" : `${m} min ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h} h ago`;
  const days = Math.round(h / 24); return days === 1 ? "yesterday" : days < 7 ? `${days} days ago` : d.toLocaleDateString("en-LK", { day: "numeric", month: "short" });
};
const greet = () => { const h = Number(new Date().toLocaleString("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Colombo" })); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };

export default async function SellerHome() {
  const auth = await requirePermission("seller.access", "/seller");
  const [shop] = await sellerShops(auth);

  if (!shop) {
    return (
      <div style={{ padding: "2rem" }}>
        <h1>Reseller hub</h1>
        <p style={{ color: "var(--muted)", marginTop: ".5rem" }}>No shop is linked to this account yet.</p>
      </div>
    );
  }

  const db = await getDb();
  const [balances, [orderStats], topProducts, recentOrders, daily, [listed], [details]] = await Promise.all([
    getAccountBalances(db, "shop", shop.id),
    db
      .select({
        totalOrders: sql<number>`count(*)::int`,
        deliveredOrders: sql<number>`count(*) filter (where ${orders.status} in ('delivered', 'completed'))::int`,
        pendingOrders: sql<number>`count(*) filter (where ${orders.status} in ('pending_confirmation', 'out_of_stock'))::int`,
        activeOrders: sql<number>`count(*) filter (where ${orders.status} in ('stock_reserved', 'processing', 'packed', 'ready_for_dispatch', 'dispatched', 'in_transit', 'out_for_delivery'))::int`,
        returnedOrders: sql<number>`count(*) filter (where ${orders.status} in ('delivery_failed', 'returning', 'returned', 'refunded'))::int`,
        grossSalesCents: sql<number>`coalesce(sum(${orders.totalCents}) filter (where ${orders.status} not in ('cancelled', 'refunded')), 0)::bigint`,
      })
      .from(orders)
      .where(eq(orders.shopId, shop.id)),
    db
      .select({
        productName: orderItems.productName,
        sku: orderItems.sku,
        imageId: sql<string | null>`(select pi.id from product_images pi where pi.product_id = ${orderItems.productId} order by pi.sort_order limit 1)`,
        unitsSold: sql<number>`sum(${orderItems.qty})::int`,
        salesCents: sql<number>`sum(${orderItems.unitPriceCents} * ${orderItems.qty})::bigint`,
        grossMarginCents: sql<number>`sum((${orderItems.unitPriceCents} - ${orderItems.unitSmartCents}) * ${orderItems.qty})::bigint`,
      })
      .from(orderItems)
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(eq(orders.shopId, shop.id))
      .groupBy(orderItems.productName, orderItems.sku, orderItems.productId)
      .orderBy(desc(sql`sum(${orderItems.qty})`))
      .limit(8),
    db
      .select({
        id: orders.id,
        reference: orders.reference,
        customerName: orders.customerName,
        status: orders.status,
        totalCents: orders.totalCents,
        placedAt: orders.placedAt,
        sellerEstimatedCents: orderFinancials.sellerEstimatedCents,
      })
      .from(orders)
      .leftJoin(orderFinancials, eq(orderFinancials.orderId, orders.id))
      .where(eq(orders.shopId, shop.id))
      .orderBy(desc(orders.placedAt))
      .limit(8),
    db.select({
      day: sql<string>`to_char(${orders.placedAt} at time zone 'Asia/Colombo', 'YYYY-MM-DD')`,
      n: sql<number>`count(*)::int`,
      earn: sql<number>`coalesce(sum(${orderFinancials.sellerEstimatedCents}), 0)::bigint`,
    }).from(orders).leftJoin(orderFinancials, eq(orderFinancials.orderId, orders.id))
      .where(and(eq(orders.shopId, shop.id), gte(orders.placedAt, new Date(Date.now() - 14 * 864e5)), sql`${orders.status} not in ('cancelled', 'draft')`))
      .groupBy(sql`1`),
    db.select({ n: sql<number>`count(*)::int` }).from(shopListings).where(and(eq(shopListings.shopId, shop.id), isNull(shopListings.removedAt))),
    db.select({ logo: shops.logoKey, description: shops.description, whatsapp: shops.whatsapp, phone: shops.contactPhone }).from(shops).where(eq(shops.id, shop.id)),
  ]);

  const stats = orderStats ?? { totalOrders: 0, deliveredOrders: 0, pendingOrders: 0, activeOrders: 0, returnedOrders: 0, grossSalesCents: 0 };
  const shopUrl = `${site.url}/s/${shop.handle}`;

  // The last 14 days, oldest first, with empty days filled in.
  const byDay = new Map(daily.map((d) => [d.day, d]));
  const days = Array.from({ length: 14 }, (_, k) => {
    const d = new Date(Date.now() - (13 - k) * 864e5);
    const key = d.toLocaleDateString("en-CA", { timeZone: "Asia/Colombo" });
    const row = byDay.get(key);
    return { key, label: d.toLocaleDateString("en-LK", { day: "numeric", month: "short", timeZone: "Asia/Colombo" }), short: d.toLocaleDateString("en-LK", { weekday: "narrow", timeZone: "Asia/Colombo" }), n: row?.n ?? 0, earn: Number(row?.earn ?? 0) };
  });
  const top = Math.max(1, ...days.map((d) => d.earn));
  const twoWeeks = days.reduce((a, d) => a + d.earn, 0), twoWeeksOrders = days.reduce((a, d) => a + d.n, 0);

  const steps = [
    { done: (listed?.n ?? 0) > 0, title: "Add products to your shop", text: "Pick from the catalogue and set your price.", href: "/shop", cta: "Find products" },
    { done: !!(details?.logo && details?.description && (details?.whatsapp || details?.phone)), title: "Finish your shop page", text: "Logo, a few words and a WhatsApp number.", href: "/seller/shop", cta: "Open My shop" },
    { done: stats.totalOrders > 0, title: "Share a product and get your first order", text: "Post it on Facebook or WhatsApp with the post kit.", href: "/seller/products", cta: "Share a product" },
  ];
  const left = steps.filter((x) => !x.done).length;
  const topUnits = Math.max(1, ...topProducts.map((p) => p.unitsSold));

  const pipe = [
    { icon: "clock", label: "To confirm", n: stats.pendingOrders, tone: "wait" },
    { icon: "box", label: "Preparing & on the way", n: stats.activeOrders, tone: "go" },
    { icon: "check", label: "Delivered", n: stats.deliveredOrders, tone: "ok" },
    { icon: "undo", label: "Returns & failed", n: stats.returnedOrders, tone: "bad" },
  ] as const;

  return (
    <div className="rv">
      <section className="rv-hero" aria-labelledby="rv-h">
        <div className="rv-hero__top">
          <div>
            <p className="rv-hi">{greet()} 👋</p>
            <h1 id="rv-h">{shop.name}</h1>
            <CopyLink url={shopUrl} label={`${site.url.replace(/^https?:\/\//, "")}/s/${shop.handle}`} />
          </div>
          <div className="rv-acts">
            <Link href="/seller/orders/new" className="rv-btn rv-btn--gold"><Icon id="plus" size={17} /> Create order</Link>
            <Link href="/shop" className="rv-btn"><Icon id="search" size={17} /> Find products</Link>
            <Link href="/seller/payouts" className="rv-btn"><Icon id="wallet" size={17} /> Withdraw</Link>
          </div>
        </div>
        <dl className="rv-money">
          <div className="rv-money__main"><dt>Ready to withdraw</dt><dd><CountUp value={balances.availableCents / 100} money /></dd><p>{balances.availableCents > 0 ? <Link href="/seller/payouts">Withdraw now →</Link> : "Earnings land here after delivery"}</p></div>
          <div><dt>On the way to you</dt><dd><CountUp value={balances.pendingCents / 100} money /></dd><p>Delivered, waiting for the cash</p></div>
          <div><dt>Total sales</dt><dd><CountUp value={Number(stats.grossSalesCents) / 100} money /></dd><p>{stats.totalOrders} order{stats.totalOrders === 1 ? "" : "s"} so far</p></div>
          <div><dt>Withdrawn</dt><dd><CountUp value={balances.withdrawnCents / 100} money /></dd><p>Paid to your bank</p></div>
        </dl>
      </section>

      {left > 0 && (
        <section className="rv-card rv-start" aria-labelledby="rv-start">
          <header>
            <div><p className="rv-k">Get started</p><h2 id="rv-start">{left === steps.length ? "Three steps to your first sale" : `${left} step${left === 1 ? "" : "s"} to go`}</h2></div>
            <div className="rv-ring" style={{ ["--p" as string]: (steps.length - left) / steps.length }} aria-label={`${steps.length - left} of ${steps.length} done`}><span>{steps.length - left}/{steps.length}</span></div>
          </header>
          <ol>
            {steps.map((x, k) => (
              <li key={x.title} data-done={x.done}>
                <span className="rv-start__n">{x.done ? <Icon id="check" size={16} /> : k + 1}</span>
                <div><b>{x.title}</b><p>{x.text}</p></div>
                {!x.done && <Link href={x.href} className="rv-btn rv-btn--ink">{x.cta} <Icon id="arrowLeft" size={15} /></Link>}
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="rv-pipe" aria-label="Orders by stage">
        {pipe.map((p) => (
          <Link key={p.label} href="/seller/orders" data-tone={p.tone} data-zero={p.n === 0}>
            <span className="rv-pipe__icon"><Icon id={p.icon} size={20} /></span>
            <span className="rv-pipe__n"><CountUp value={p.n} /></span>
            <span className="rv-pipe__l">{p.label}</span>
          </Link>
        ))}
      </section>

      <div className="rv-grid">
        <section className="rv-card rv-chart" aria-labelledby="rv-chart">
          <header>
            <div><p className="rv-k">Last 14 days</p><h2 id="rv-chart">What you earned</h2></div>
            <p className="rv-chart__sum"><b>{fmt(twoWeeks)}</b><small>{twoWeeksOrders} order{twoWeeksOrders === 1 ? "" : "s"}</small></p>
          </header>
          <div className="rv-bars" data-empty={twoWeeks === 0}>
            {days.map((d, k) => (
              <div key={d.key} className="rv-bar" data-zero={d.earn === 0} style={{ ["--h" as string]: d.earn / top, ["--i" as string]: k }} tabIndex={0} aria-label={`${d.label}: ${fmt(d.earn)}, ${d.n} order${d.n === 1 ? "" : "s"}`}>
                <i />
                <span className="rv-bar__tip"><b>{fmt(d.earn)}</b>{d.label} · {d.n} order{d.n === 1 ? "" : "s"}</span>
                <small aria-hidden="true">{k % 2 === 1 || k === 13 ? d.short : ""}</small>
              </div>
            ))}
            {twoWeeks === 0 && <p className="rv-bars__empty"><Icon id="sparkle" size={18} /> Your earnings will grow here as orders come in.</p>}
          </div>
        </section>

        <section className="rv-card" aria-labelledby="rv-best">
          <header><div><p className="rv-k">Sales report</p><h2 id="rv-best">Best sellers</h2></div></header>
          {topProducts.length === 0 ? (
            <div className="rv-empty"><span><Icon id="tag" size={24} /></span><p>No sales yet. Share a product to start earning.</p><Link href="/seller/products" className="rv-btn rv-btn--ink">Share a product</Link></div>
          ) : (
            <ol className="rv-best">
              {topProducts.map((p, k) => (
                <li key={p.sku} style={{ ["--w" as string]: p.unitsSold / topUnits, ["--i" as string]: k }}>
                  {p.imageId ? <img src={`/media/products/${p.imageId}-sm.webp`} alt="" width={44} height={44} loading="lazy" /> : <span className="rv-best__ph"><Icon id="box" size={18} /></span>}
                  <div><b>{p.productName}</b><i aria-hidden="true" /><small>{p.unitsSold} sold</small></div>
                  <em>{fmt(Number(p.grossMarginCents))}</em>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="rv-card rv-recent" aria-labelledby="rv-recent">
          <header><div><p className="rv-k">Recent activity</p><h2 id="rv-recent">Latest orders</h2></div>{recentOrders.length > 0 && <Link href="/seller/orders" className="rv-more">All orders →</Link>}</header>
          {recentOrders.length === 0 ? (
            <div className="rv-empty"><span><Icon id="receipt" size={24} /></span><p>No orders yet. When a customer orders from your link, it shows here.</p></div>
          ) : (
            <ul className="rv-orders">
              {recentOrders.map((o, k) => {
                const [label, tone] = STATUS[o.status] ?? [o.status, "wait"];
                return (
                  <li key={o.id} style={{ ["--i" as string]: k }}>
                    <Link href={`/seller/orders/${o.id}`}>
                      <span className="rv-orders__av">{(o.customerName || "?").slice(0, 1).toUpperCase()}</span>
                      <span className="rv-orders__who"><b>{o.customerName}</b><small>{o.reference} · {ago(new Date(o.placedAt))}</small></span>
                      <span className="rv-pill" data-tone={tone}>{label}</span>
                      <span className="rv-orders__amt"><b>{fmt(o.totalCents)}</b>{o.sellerEstimatedCents != null && <small>You earn {fmt(o.sellerEstimatedCents)}</small>}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
