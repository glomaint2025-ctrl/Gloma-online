import Link from "next/link";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { requirePermission } from "@/server/auth/session";
import { sellerShops } from "@/server/auth/current";
import { getDb } from "@/server/db/client";
import { orderFinancials, orderItems, orders, shops } from "@/server/db/schema";
import { getAccountBalances } from "@/server/finance/service";
import { site } from "@/config/site";
import { formatLkr } from "@/server/lib/money";
import { Icon } from "@/components/ui/Icons";
import CountUp from "@/components/seller/CountUp";
import CopyShop from "@/components/seller/CopyShop";
import EarnChart from "@/components/seller/EarnChart";
import ShareTools from "@/components/seller/ShareTools";
import { lastDays } from "@/components/seller/DayBars";
import { STATUS, ago, greet } from "@/components/seller/dashText";
import { actorOf } from "@/server/auth/guard";
import { myListings } from "@/server/marketplace/service";
import { orderPhotos } from "@/server/orders/photos";

export const dynamic = "force-dynamic";

const fmt = (cents: number) => `Rs ${Math.round(cents / 100).toLocaleString("en-LK")}`;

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
  const [balances, [orderStats], sold, recentOrders, daily, listings, [details]] = await Promise.all([
    getAccountBalances(db, "shop", shop.id),
    db
      .select({
        totalOrders: sql<number>`count(*)::int`,
        returnedOrders: sql<number>`count(*) filter (where ${orders.status} in ('delivery_failed', 'returning'))::int`,
        packingCents: sql<number>`coalesce(sum(${orderFinancials.sellerEstimatedCents}) filter (where ${orders.status} in ('stock_reserved', 'processing', 'packed', 'ready_for_dispatch')), 0)::bigint`,
        courierCents: sql<number>`coalesce(sum(${orderFinancials.sellerEstimatedCents}) filter (where ${orders.status} in ('dispatched', 'in_transit', 'out_for_delivery')), 0)::bigint`,
        grossSalesCents: sql<number>`coalesce(sum(${orders.totalCents}) filter (where ${orders.status} not in ('cancelled', 'refunded')), 0)::bigint`,
      })
      .from(orders)
      .leftJoin(orderFinancials, eq(orderFinancials.orderId, orders.id))
      .where(eq(orders.shopId, shop.id)),
    db
      .select({ productId: orderItems.productId, units: sql<number>`sum(${orderItems.qty})::int` })
      .from(orderItems)
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(and(eq(orders.shopId, shop.id), sql`${orders.status} not in ('cancelled', 'draft')`))
      .groupBy(orderItems.productId),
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
      .limit(4),
    db.select({
      day: sql<string>`to_char(${orders.placedAt} at time zone 'Asia/Colombo', 'YYYY-MM-DD')`,
      n: sql<number>`count(*)::int`,
      earn: sql<number>`coalesce(sum(${orderFinancials.sellerEstimatedCents}), 0)::bigint`,
    }).from(orders).leftJoin(orderFinancials, eq(orderFinancials.orderId, orders.id))
      .where(and(eq(orders.shopId, shop.id), gte(orders.placedAt, new Date(Date.now() - 14 * 864e5)), sql`${orders.status} not in ('cancelled', 'draft')`))
      .groupBy(sql`1`),
    myListings(db, actorOf(auth), shop.id),
    db.select({ logo: shops.logoKey, description: shops.description, whatsapp: shops.whatsapp, phone: shops.contactPhone }).from(shops).where(eq(shops.id, shop.id)),
  ]);

  const stats = orderStats ?? { totalOrders: 0, returnedOrders: 0, packingCents: 0, courierCents: 0, grossSalesCents: 0 };
  const days = lastDays(daily.map((d) => ({ day: d.day, n: d.n, cents: d.earn })));
  const photos = await orderPhotos(db, recentOrders.map((o) => o.id));

  // What to share next: products customers can buy now, the best selling first, then the ones that earn most.
  const units = new Map(sold.map((x) => [x.productId, x.units]));
  const share = shop.status !== "approved" ? [] : listings.flatMap((m) => {
    if (!m.visible || !m.product || !m.product.images[0]) return [];
    const lead = m.rows.filter((x) => x.priceCents !== null && x.variant.stock > 0).sort((a, b) => a.priceCents! - b.priceCents!)[0];
    return lead && (lead.profitCents ?? 0) > 0 ? [{ m, p: m.product, name: m.listing.title || m.productName, price: `${m.rows.length > 1 ? "from " : ""}${formatLkr(lead.priceCents!)}`, earn: lead.profitCents!, sold: units.get(m.product.id) ?? 0 }] : [];
  }).sort((a, b) => b.sold - a.sold || b.earn - a.earn).slice(0, 3);

  const steps = [
    { done: listings.length > 0, title: "Add products to your shop", text: "Pick from the catalogue and set your price.", href: "/shop", cta: "Find products" },
    { done: !!(details?.logo && details?.description && (details?.whatsapp || details?.phone)), title: "Finish your shop page", text: "Logo, a few words and a WhatsApp number.", href: "/seller/shop", cta: "Open My shop" },
    { done: stats.totalOrders > 0, title: "Share a product and get your first order", text: "Post it on Facebook or WhatsApp with the post kit.", href: "/seller/products", cta: "Share a product" },
  ];
  const left = steps.filter((x) => !x.done).length;
  // The money on its way, stop by stop, to the reseller's bank.
  const road = [
    { label: "Being packed", cents: Number(stats.packingCents), href: "/seller/orders?tab=active" },
    { label: "With the courier", cents: Number(stats.courierCents), href: "/seller/orders?tab=dispatched" },
    { label: "Waiting for the cash", cents: balances.pendingCents, href: "/seller/orders?tab=delivered" },
    { label: "Paid to your bank", cents: balances.withdrawnCents, href: "/seller/payouts" },
  ];

  return (
    <div className="rh-home">
      <section className="rh-hero" aria-labelledby="rh-h">
        <div className="rh-hero__top">
          <div>
            <p>{greet()}, <a href={`/s/${shop.handle}`}>{shop.name}</a></p>
            <h1 id="rh-h"><small>Ready to withdraw</small><span className="rh-num"><CountUp value={Math.floor(balances.availableCents / 100)} money /></span></h1>
          </div>
          <div className="rh-acts">
            <Link href="/seller/payouts" className="rh-btn rh-btn--ink">Withdraw</Link>
            <CopyShop url={`${site.url}/s/${shop.handle}`} />
            {shop.status === "approved" && <Link href="/seller/orders/new" className="rh-btn rh-btn--line rh-pc"><Icon id="plus" size={17} /> New order</Link>}
          </div>
        </div>
        <div className="rh-road">
          <svg viewBox="0 0 1000 80" preserveAspectRatio="none" aria-hidden="true"><path d="M8 40C160 -10 200 70 335 40S560 0 665 40 C740 62 850 50 992 30" /></svg>
          <ol>{road.map((x) => <li key={x.label}><Link href={x.href}>{x.label}<b>{fmt(x.cents)}</b></Link></li>)}</ol>
        </div>
      </section>

      {stats.returnedOrders > 0 && <Link className="rh-alert" href="/seller/orders?tab=problems"><Icon id="undo" size={18} /><span>{stats.returnedOrders} order{stats.returnedOrders === 1 ? "" : "s"} not delivered or coming back</span><b>See why</b></Link>}

      {left > 0 && (
        <section className="rh-card rh-start" aria-labelledby="rh-start">
          <header><h2 id="rh-start">{left === steps.length ? "Three steps to your first sale" : `${left} step${left === 1 ? "" : "s"} to go`}</h2><b>{steps.length - left}/{steps.length}</b></header>
          <ol>
            {steps.map((x, k) => (
              <li key={x.title} data-done={x.done}>
                <span>{x.done ? <Icon id="check" size={18} /> : k + 1}</span>
                <div><b>{x.title}</b>{!x.done && <p>{x.text}</p>}</div>
                {!x.done && <Link href={x.href} className="rh-btn rh-btn--ink rh-btn--sm">{x.cta}</Link>}
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="rh-two">
        <section className="rh-card" aria-labelledby="rh-recent">
          <header><h2 id="rh-recent">Latest orders</h2>{recentOrders.length > 0 && <Link href="/seller/orders" className="rh-more">All orders</Link>}</header>
          {recentOrders.length === 0 ? (
            <div className="rh-none"><Icon id="receipt" size={26} /><p>No orders yet. When a customer orders from your link, it shows here.</p></div>
          ) : (
            <ul className="rh-ords">
              {recentOrders.map((o) => {
                const [label, tone] = STATUS[o.status] ?? [o.status, "wait"];
                return (
                  <li key={o.id}>
                    <Link href={`/seller/orders/${o.id}`}>
                      {photos.has(o.id) ? <img src={`/media/products/${photos.get(o.id)}-sm.webp`} alt="" width={52} height={52} loading="lazy" /> : <span className="rh-ph0"><Icon id="box" size={20} /></span>}
                      <span><b>{o.customerName}</b><small><span><i className="rh-dot" data-tone={tone} />{label}</span> <span>· {ago(new Date(o.placedAt))}</span></small></span>
                      <span className="rh-r"><b>{fmt(o.totalCents)}</b>{o.sellerEstimatedCents != null && o.status !== "cancelled" && <small className="rh-earn">You earn {fmt(o.sellerEstimatedCents)}</small>}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="rh-card" aria-labelledby="rh-share">
          <header><h2 id="rh-share">Share these today</h2><Link href="/seller/products" className="rh-more">My products</Link></header>
          {share.length === 0 ? (
            <div className="rh-none"><Icon id="tag" size={26} /><p>{shop.status === "approved" ? "Add products to your shop and the best ones to share show here." : "You can share products once your shop is approved."}</p><Link href="/shop" className="rh-btn rh-btn--ink rh-btn--sm">Find products</Link></div>
          ) : (
            <ul className="rh-share">
              {share.map(({ m, p, name, price, earn, sold: n }) => (
                <li key={m.listing.id}>
                  <img src={`/media/products/${p.images[0].id}-sm.webp`} alt="" width={68} height={68} loading="lazy" />
                  <span><b>{name}</b><small className="rh-earn">You earn {fmt(earn)}{n > 0 && ` · ${n} sold`}</small></span>
                  <ShareTools name={name} url={`${site.url}/s/${shop.handle}/${p.slug}`} price={price} text={`${name}: ${price}`} description={m.listing.description || p.description} photos={p.images.map((i) => `/media/products/${i.id}`)} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <EarnChart days={days} sales={fmt(Number(stats.grossSalesCents))} orders={stats.totalOrders} />
    </div>
  );
}
