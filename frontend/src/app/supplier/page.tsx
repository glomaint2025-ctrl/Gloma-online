import Link from "next/link";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { fulfilmentGroups, orderItems, orders, products, supplierDocuments, warehouses } from "@/server/db/schema";
import { supplierContext } from "@/server/auth/current";
import { IN_PROGRESS, SOLD, supplierDashboard } from "@/server/supplier/dashboard";
import { Icon } from "@/components/ui/Icons";
import { lastDays } from "@/components/seller/DayBars";
import EarnChart from "@/components/seller/EarnChart";
import Bench from "@/components/supplier/Bench";
import { ParcelStep, ParcelSteps } from "@/components/supplier/ParcelStep";
import { canAccessOrg } from "@/server/auth/rbac";
import { getAccountBalances } from "@/server/finance/service";
import { inventoryFor } from "@/server/inventory/service";
import { itemPhotos, productPhotos } from "@/server/orders/photos";
import { supplierQueue } from "@/server/orders/service";

export const metadata = { title: "Overview" };

const fmt = (cents: number) => `Rs ${Math.round(cents / 100).toLocaleString("en-LK")}`;
const list = (xs: readonly string[]) => sql.join(xs.map((x) => sql`${x}`), sql`, `);
const ORG: Record<string, [string, string]> = {
  draft: ["Not sent yet", "wait"], under_review: ["Being reviewed", "wait"], approved: ["Approved", "ok"], rejected: ["Changes needed", "bad"], suspended: ["Suspended", "bad"],
};
const PRODUCT: Record<string, [string, string]> = {
  approved: ["Live", "ok"], pending_review: ["In review", "wait"], draft: ["Draft", "go"], rejected: ["Needs changes", "bad"], archived: ["Archived", "go"],
};
const day = (d: Date) => d.toLocaleString("en-GB", { timeZone: "Asia/Colombo", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const ago = (d: Date) => {
  const h = Math.round((Date.now() - d.getTime()) / 36e5);
  if (h < 1) return "just now"; if (h < 24) return `${h} h ago`;
  const days = Math.round(h / 24); return days === 1 ? "yesterday" : days < 7 ? `${days} days ago` : d.toLocaleDateString("en-LK", { day: "numeric", month: "short" });
};

export default async function SupplierHome() {
  const { actor, org, db } = await supplierContext();
  const mine = and(eq(fulfilmentGroups.organizationId, org.id));
  const [dash, recent, [docs], [whs], daily, stages] = await Promise.all([
    supplierDashboard(db, org.id),
    db.select({
      id: products.id, name: products.name, status: products.status, createdAt: products.createdAt,
      imageId: sql<string | null>`(select pi.id from product_images pi where pi.product_id = ${products.id} order by pi.sort_order limit 1)`,
    }).from(products).where(eq(products.organizationId, org.id)).orderBy(desc(products.createdAt)).limit(6),
    db.select({ n: sql<number>`count(*)::int` }).from(supplierDocuments).where(and(eq(supplierDocuments.organizationId, org.id), eq(supplierDocuments.kind, "business_registration"))),
    db.select({ n: sql<number>`count(*)::int` }).from(warehouses).where(eq(warehouses.organizationId, org.id)),
    // Orders for this supplier's products, by day: the supplier's own price × quantity (cancelled and returned left out).
    db.select({
      day: sql<string>`to_char(${orders.placedAt} at time zone 'Asia/Colombo', 'YYYY-MM-DD')`,
      n: sql<number>`count(distinct ${orders.id})::int`,
      cents: sql<number>`coalesce(sum(${orderItems.qty} * ${orderItems.unitCostCents}), 0)::bigint`,
    }).from(orderItems).innerJoin(fulfilmentGroups, eq(fulfilmentGroups.id, orderItems.groupId)).innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(and(mine, gte(orders.placedAt, new Date(Date.now() - 14 * 864e5)), sql`${orders.status} in (${list([...SOLD, ...IN_PROGRESS])})`))
      .groupBy(sql`1`),
    db.select({
      toPack: sql<number>`count(*) filter (where ${fulfilmentGroups.status} in ('pending', 'stock_reserved', 'processing', 'packed', 'ready_for_dispatch') and ${orders.status} not in ('cancelled', 'pending_confirmation', 'draft'))::int`,
      onWay: sql<number>`count(*) filter (where ${orders.status} in ('dispatched', 'in_transit', 'out_for_delivery'))::int`,
      delivered: sql<number>`count(*) filter (where ${orders.status} in (${list(SOLD)}))::int`,
      returned: sql<number>`count(*) filter (where ${orders.status} in ('delivery_failed', 'return_requested', 'returning', 'returned', 'refunded'))::int`,
    }).from(fulfilmentGroups).innerJoin(orders, eq(orders.id, fulfilmentGroups.orderId)).where(mine),
  ]);
  const c = dash.counts, t = dash.totals;
  const added = (c.draft ?? 0) + (c.pending_review ?? 0) + (c.approved ?? 0) + (c.rejected ?? 0);
  const submitted = ["under_review", "approved", "suspended"].includes(org.status);
  const steps = [
    { done: docs.n > 0, label: "Upload your business registration", href: "/supplier/verification", cta: "Upload" },
    { done: submitted, label: "Send your application for review", href: "/supplier/verification", cta: "Send" },
    { done: org.status === "approved", label: "Gloma Online approves your account", href: "/supplier/verification", cta: "See status" },
    { done: whs.n > 0, label: "Add a warehouse (where you keep stock)", href: "/supplier/inventory", cta: "Add warehouse" },
    { done: added > 0, label: "Add your first product", href: "/supplier/products/new", cta: "Add product" },
    { done: (c.approved ?? 0) > 0, label: "Get a product approved", href: "/supplier/products", cta: "My products" },
  ];
  const left = steps.filter((s) => !s.done).length;
  const st = stages[0] ?? { toPack: 0, onWay: 0, delivered: 0, returned: 0 };
  const [orgLabel, orgTone] = ORG[org.status] ?? [org.status, "wait"];

  const best = dash.rows.slice(0, 5);
  const mayPack = canAccessOrg(actor.grants, org.id, "supplier.orders.fulfil");
  const [queue, balances, stock] = await Promise.all([
    mayPack ? supplierQueue(db, actor, org.id, "open") : null,
    canAccessOrg(actor.grants, org.id, "supplier.finance.read") ? getAccountBalances(db, "organization", org.id) : null,
    inventoryFor(db, actor, org.id),
  ]);
  const parcels = (queue?.groups ?? []).filter((x) => x.orderStatus !== "cancelled");
  // Free stock per option, across this supplier's warehouses.
  const free = new Map<string, { productId: string; name: string; option: string; n: number }>();
  for (const r of stock) {
    const v = free.get(r.variantId) ?? { productId: r.productId, name: r.productName, option: r.optionLabel, n: 0 };
    v.n += (r.onHand ?? 0) - (r.reserved ?? 0);
    free.set(r.variantId, v);
  }
  const low = [...free.entries()].filter(([, v]) => v.n <= 5).sort((x, y) => x[1].n - y[1].n).slice(0, 4);
  const show = parcels.slice(0, 8);
  const [lines, pics] = await Promise.all([itemPhotos(db, show.flatMap((x) => x.items.map((i) => i.id))), productPhotos(db, [...new Set([...low.map(([, v]) => v.productId), ...best.map((r) => r.productId), ...recent.map((p) => p.id)])])]);
  const sm = (id: string | undefined) => (id ? `/media/products/${id}-sm.webp` : null);
  const thumb = (id: string | undefined) => (id ? <img src={sm(id)!} alt="" width={56} height={56} loading="lazy" /> : <span className="rh-ph0"><Icon id="box" size={20} /></span>);
  const bench = show.map(({ g, ref, orderStatus, city, items, shipment }) => {
    const photo = sm(lines.get(items[0]?.id)), held = orderStatus === "on_hold";
    const late = g.dueBy && g.dueBy.getTime() < Date.now();
    return {
      id: g.id, photo, title: ref,
      box: (
        <>
          {photo ? <img src={photo} alt="" /> : <span className="rh-ph0"><Icon id="box" size={40} /></span>}
          <div>
            {items.slice(0, 3).map((i) => <h2 key={i.id}>{i.qty} × {i.name}{i.option && <small>{i.option}</small>}</h2>)}
            {items.length > 3 && <p>{`and ${items.length - 3} more`}</p>}
            <p><Link href={`/supplier/orders/${g.id}`}>{ref}</Link> <span>to {city}</span></p>
            {g.dueBy && <p data-late={late || undefined}>{late ? `Overdue: was due ${day(g.dueBy)}` : `Dispatch by ${day(g.dueBy)}`}</p>}
            {held && <p data-late>On hold. Don&apos;t send it until the reseller resumes it.</p>}
            <ParcelSteps status={g.status} />
            <div className="rh-acts">
              <ParcelStep id={g.id} status={g.status} booked={!!shipment} held={held} />
              <Link className="rh-btn rh-btn--line" href={`/supplier/orders/${g.id}/slip`} target="_blank">Packing slip</Link>
            </div>
          </div>
        </>
      ),
    };
  });

  return (
    <div className="rh-home">
      <div className="rh-work">
        <section className="rh-bench" aria-labelledby="sp-h">
          <h1 id="sp-h">{parcels.length ? `${parcels.length} parcel${parcels.length === 1 ? "" : "s"} to send` : st.delivered + st.onWay > 0 ? "All sent" : "No parcels yet"}</h1>
          <p>{org.name} <span className="rh-org" data-tone={orgTone}><Icon id={orgTone === "ok" ? "shield" : "clock"} size={14} /> {orgLabel}</span></p>
          {bench.length ? <Bench items={bench} /> : (
            <div className="rh-box rh-box--none"><Icon id="box" size={34} /><div><h2>Nothing to pack now</h2><p>When a customer orders one of your products, it shows here with its stock already kept aside.</p>
              <div className="rh-acts"><Link className="rh-btn rh-btn--gold" href="/supplier/products/new">Add product</Link></div></div></div>
          )}
          {parcels.length > show.length && <Link className="rh-bench__all" href="/supplier/orders">See all {parcels.length} parcels</Link>}
        </section>
        <div className="rh-cash">
          <section className="rh-money">
            {balances
              ? <><h2>Ready to withdraw</h2><p className="rh-num">{fmt(Math.floor(balances.availableCents / 100) * 100)}</p><Link className="rh-btn rh-btn--ink" href="/supplier/payments">Withdraw</Link></>
              : <><h2>Your earnings</h2><p className="rh-num">{fmt(t.soldCents)}</p></>}
          </section>
          <section className="rh-card" aria-label="Your figures">
            <dl className="rh-kv">
              <div><dt>On the way to customers</dt><dd>{fmt(t.goingCents)}</dd></div>
              {balances && <div><dt>Waiting for the cash</dt><dd>{fmt(balances.pendingCents)}</dd></div>}
              <div><dt>Delivered so far</dt><dd>{fmt(t.soldCents)}</dd></div>
              <div><dt>Units sold</dt><dd>{t.soldUnits}</dd></div>
              {st.returned > 0 && <div><dt>Returns &amp; failed</dt><dd><Link href="/supplier/orders?tab=dispatched">{st.returned}</Link></dd></div>}
            </dl>
          </section>
        </div>
      </div>

      {org.status === "rejected" && org.statusReason && <Link className="rh-alert" href="/supplier/verification"><Icon id="undo" size={18} /><span><span>Changes needed</span>: {org.statusReason}</span><b>Update and resend</b></Link>}
      {org.status === "suspended" && <p className="rh-alert"><Icon id="shield" size={18} /><span><span>Account suspended</span>. {org.statusReason}</span></p>}

      {left > 0 && (
        <section className="rh-card rh-start" aria-labelledby="sp-start">
          <header><h2 id="sp-start">{left} step{left === 1 ? "" : "s"} to start selling</h2><b>{steps.length - left}/{steps.length}</b></header>
          <ol>
            {steps.map((s, k) => (
              <li key={s.label} data-done={s.done}><span>{s.done ? <Icon id="check" size={18} /> : k + 1}</span><b>{s.label}</b>{!s.done && <Link className="rh-btn rh-btn--ink rh-btn--sm" href={s.href}>{s.cta}</Link>}</li>
            ))}
          </ol>
        </section>
      )}

      <div className="rh-two">
        <section className="rh-card" aria-labelledby="sp-low">
          <header><h2 id="sp-low">Refill soon</h2><Link className="rh-more" href="/supplier/inventory">All stock</Link></header>
          {low.length === 0 ? <div className="rh-none"><Icon id="check" size={26} /><p>{free.size ? "Every product has enough stock." : "Your products and their stock show here."}</p></div> : (
            <ul className="rh-lvl">
              {low.map(([id, v]) => <li key={id} data-low>{thumb(pics.get(v.productId))}<div><b>{v.name}</b>{v.option && <small>{v.option}</small>}<i style={{ ["--w" as string]: Math.max(0, v.n) / 20 }} /></div><b>{v.n > 0 ? `${v.n} left` : "Sold out"}</b></li>)}
            </ul>
          )}
        </section>
        <section className="rh-card" aria-labelledby="sp-best">
          <header><h2 id="sp-best">Best sellers</h2></header>
          {best.length === 0 ? <div className="rh-none"><Icon id="tag" size={26} /><p>No orders yet. When a customer orders one of your live products, it shows here.</p></div> : (
            <ul className="rh-lvl">
              {best.map((r) => <li key={r.productId}>{thumb(pics.get(r.productId))}<div><Link href={`/supplier/products/${r.productId}`}><b>{r.name}</b></Link><small><span>{`${r.soldUnits} sold`}</span>{r.goingUnits > 0 && <span className="rh-dotted">{`${r.goingUnits} on the way`}</span>}</small></div><b>{fmt(r.soldCents + r.goingCents)}</b></li>)}
            </ul>
          )}
        </section>
      </div>

      <EarnChart days={lastDays(daily)} title="Orders for your products" empty="Orders for your products will show here." />

      <section className="rh-card" aria-labelledby="sp-recent">
        <header><h2 id="sp-recent">Your products</h2><Link className="rh-more" href="/supplier/products">All products</Link></header>
        {added > 0 && <ul className="rh-chips">{(["approved", "pending_review", "draft", "rejected"] as const).filter((k) => c[k]).map((k) => <li key={k}><Link href={`/supplier/products?status=${k}`}><i className="rh-dot" data-tone={PRODUCT[k][1]} />{PRODUCT[k][0]} <b>{c[k]}</b></Link></li>)}</ul>}
        {recent.length === 0 ? <div className="rh-none"><Icon id="box" size={26} /><p>Add a product and Gloma Online will review it.</p><Link href="/supplier/products/new" className="rh-btn rh-btn--ink rh-btn--sm">Add product</Link></div> : (
          <ul className="rh-ords rh-ords--2">
            {recent.map((p) => {
              const [label, tone] = PRODUCT[p.status] ?? [p.status, "wait"];
              return <li key={p.id}><Link href={`/supplier/products/${p.id}`}>{thumb(pics.get(p.id))}<span><b>{p.name}</b><small>Added {ago(new Date(p.createdAt))}</small></span><small><i className="rh-dot" data-tone={tone} />{label}</small></Link></li>;
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
