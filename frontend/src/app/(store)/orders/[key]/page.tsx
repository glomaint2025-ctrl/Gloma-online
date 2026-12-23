import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import OrderTools from "@/components/store/OrderTools";
import { Icon } from "@/components/ui/Icons";
import { getDb } from "@/server/db/client";
import { customerOrders } from "@/server/orders/service";
import { customerStep, ORDER_LABEL } from "@/server/orders/machine";
import { formatLkr } from "@/server/lib/money";
import { SHIPMENT_LABEL } from "@/server/logistics/shipping";
import { reviewableItems } from "@/server/reviews/service";
import ReviewItems from "@/components/store/ReviewItems";

// The address holds the customer's private key: never indexed, never sent to other sites as a referrer.
export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

const STEPS = [["receipt", "Order received"], ["box", "Being prepared"], ["truck", "On the way"], ["home", "Delivered"]] as const;
const NOW = ["We have your order", "Your order is being prepared", "Your order is on the way", "Your order has arrived"];
const CLOSED = ["cancelled", "returning", "returned", "refunded"];
const when = (d: Date) => d.toLocaleString("en-GB", { timeZone: "Asia/Colombo", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const wa = (n: string) => (n.startsWith("+") ? n.slice(1) : `94${n.slice(1)}`);

export default async function CustomerOrder({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const db = await getDb();
  const list = await customerOrders(db, key);
  if (!list.length) notFound();
  const toReview = list.some((o) => o.status === "delivered" || o.status === "completed") ? await reviewableItems(db, key) : [];
  const total = list.reduce((s, o) => s + o.codCents, 0);

  const off = list.every((o) => CLOSED.includes(o.status));
  const now = Math.min(...list.map((o) => customerStep(o.status)));

  return (
    <div className="s-wrap">
      <div className="s-order">
        <header className="od-hero">
        <span className="od-hero__icon"><Icon id={off ? "undo" : STEPS[now][0]} size={30} /></span>
        <p className="od-hero__now">{off ? ORDER_LABEL[list[0].status] : list.length === 1 ? NOW[now] : `Thank you, ${list[0].customerName.split(" ")[0]}`}</p>
        <h1>{list.length === 1 ? `Order ${list[0].reference}` : `${list.length} orders placed`}</h1>
        <p className="s-order__lead">
          {list.every((o) => o.status === "cancelled") ? "This order was cancelled. You have nothing to pay."
            : off ? "This order is closed. Contact the seller if you have a question about it."
            : list.every((o) => o.status === "delivered" || o.status === "completed")
            ? (total > 0 ? <>Delivered. You paid <b>{formatLkr(total)}</b> in cash on delivery.</> : <>Delivered. It was already paid for.</>)
            : total > 0 ? <>Pay <b>{formatLkr(total)}</b> in cash when it arrives. Keep this page: bookmark it to check on your order.</>
            : <>It&apos;s already paid: nothing to pay at the door. Keep this page: bookmark it to check on your order.</>}
          {list.some((o) => o.status === "pending_confirmation") && " The reseller may call you on the number ending " + list[0].phoneEnd + " to confirm."}
        </p>
        <OrderTools reference={list.length === 1 ? list[0].reference : null} />
        </header>

        {toReview.length > 0 && <ReviewItems access={key} items={toReview} />}

        {list.map((o) => {
          const step = customerStep(o.status);
          const closed = CLOSED.includes(o.status);
          return (
            <section key={o.reference} className="s-order__card" aria-labelledby={`o-${o.reference}`}>
              <div className="s-order__head">
                <div>
                  <h2 id={`o-${o.reference}`} className="mono">{o.reference}</h2>
                  <p>{o.seller ? <>Sold by <Link href={`/s/${o.seller.handle}`}>{o.seller.name}</Link></> : "Sold by Gloma Online"} · {when(o.placedAt)}</p>
                </div>
                <span className="s-status" data-tone={closed ? "bad" : step === 3 ? "good" : "info"}>{ORDER_LABEL[o.status]}</span>
              </div>
              {!closed && (
                <ol className="s-track" aria-label="Progress" style={{ "--at": step } as React.CSSProperties}>
                  {STEPS.map(([icon, s], i) => <li key={s} data-done={i <= step} aria-current={i === step ? "step" : undefined}><span><Icon id={i < step ? "check" : icon} size={19} /></span>{s}</li>)}
                </ol>
              )}
              <ul className="s-order__items">
                {o.items.map((i, n) => (
                  <li key={n}><span>{i.qty} × {i.name}{i.option && ` · ${i.option}`}</span><span className="mono">{formatLkr(i.unitPriceCents * i.qty)}</span></li>
                ))}
                <li><span>Delivery</span><span className="mono">{o.deliveryChargeCents ? formatLkr(o.deliveryChargeCents) : "No charge"}</span></li>
                <li className="total"><span>{o.codCents > 0 ? "Cash on delivery" : "Already paid"}</span><span className="mono">{formatLkr(o.codCents > 0 ? o.codCents : o.totalCents)}</span></li>
              </ul>
              {o.shipments.filter((s) => s.trackingNumber).map((s, i) => (
                <div key={i} className="s-trk">
                  <p><b>{o.shipments.length > 1 ? `Parcel ${i + 1}: ` : ""}{s.courier}</b> · waybill <span className="mono">{s.link ? <a href={s.link} target="_blank" rel="noopener noreferrer">{s.trackingNumber}</a> : s.trackingNumber}</span></p>
                  {s.last && <p>{SHIPMENT_LABEL[s.last.status]}{s.last.location ? `, ${s.last.location}` : ""} · {when(s.last.at)}</p>}
                  {s.status === "failed_attempt" && <p>The courier couldn&apos;t deliver it. They will usually try again; keep your phone on, or contact the seller.</p>}
                </div>
              ))}
              {o.status === "delivered" && <p className="s-fine" style={{ textAlign: "left" }}>Something wrong with your order? Contact the seller. Returns are arranged through them.</p>}
              <p className="s-order__to"><b>Delivering to</b> {o.customerName}, {o.city}, {o.district}</p>
              {o.seller && (o.seller.whatsapp || o.seller.phone || o.seller.email) && (
                <p className="s-order__help">Questions? Contact {o.seller.name}:{" "}
                  {o.seller.whatsapp && <a href={`https://wa.me/${wa(o.seller.whatsapp)}?text=${encodeURIComponent(`Order ${o.reference}`)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
                  {o.seller.phone && <> · <a href={`tel:${o.seller.phone}`}>{o.seller.phone}</a></>}
                  {o.seller.email && <> · <a href={`mailto:${o.seller.email}?subject=${encodeURIComponent(`Order ${o.reference}`)}`}>Email</a></>}
                </p>
              )}
              <p className="s-order__help"><Link href={`/help?order=${encodeURIComponent(o.reference)}`}>Still need help? Ask Gloma Online</Link></p>
            </section>
          );
        })}
        <p className="s-fine">The courier&apos;s waybill number appears here once your parcel is handed over.</p>
        {list[0].seller && <Link className="s-btn s-btn--line" href={`/s/${list[0].seller.handle}`} style={{ marginTop: "1.2rem" }}>Back to {list[0].seller.name}</Link>}
      </div>
    </div>
  );
}
