import Link from "next/link";
import { supplierContext } from "@/server/auth/current";
import { supplierQueue, type QueueTab } from "@/server/orders/service";
import { itemPhotos } from "@/server/orders/photos";
import { ParcelStep, ParcelSteps } from "@/components/supplier/ParcelStep";
import { Icon } from "@/components/ui/Icons";
import { Empty } from "@/components/admin/ui";
import { GroupPill } from "@/components/orders/Pills";
import { activeProviders } from "@/server/logistics/service";

export const metadata = { title: "Orders to pack" };
const TABS: { key: QueueTab; label: string }[] = [
  { key: "to_pick", label: "To pick" }, { key: "picking", label: "Picking" }, { key: "packed", label: "Packed" }, { key: "ready", label: "Ready for dispatch" }, { key: "dispatched", label: "Sent" },
];
const day = (d: Date) => d.toLocaleString("en-GB", { timeZone: "Asia/Colombo", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default async function SupplierOrders({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === sp.tab)?.key ?? "to_pick";
  const { actor, org, db } = await supplierContext();
  const { counts, groups } = await supplierQueue(db, actor, org.id, tab);
  const photos = await itemPhotos(db, groups.map((x) => x.items[0]?.id).filter(Boolean));
  const now = Date.now();
  const couriers = tab === "packed" || tab === "ready" ? await activeProviders(db) : [];

  return (
    <>
      <header className="rh-ph"><div><h1>Orders to pack</h1><p>Stock for these is already kept aside. Most urgent first. Customer details are for delivery only.</p></div></header>
      <nav className="rh-stops rh-stops--5" aria-label="Parcels by stage">
        {TABS.map((t) => <Link key={t.key} href={`/supplier/orders?tab=${t.key}`} aria-current={t.key === tab ? "page" : undefined}><b className="rh-num">{counts[t.key]}</b>{t.label}</Link>)}
      </nav>
      {couriers.length > 0 && groups.some((x) => x.shipment?.status === "booked") && (
        <p className="o-sub" style={{ marginBottom: ".8rem" }}>Pickup list for the courier (CSV, parcels booked but not handed over):{" "}
          {couriers.map((c, i) => <span key={c.id}>{i > 0 && " · "}<a href={`/supplier/orders/manifest?provider=${c.id}`}>{c.name}</a></span>)}
        </p>
      )}
      {groups.length === 0 ? <Empty>{tab === "to_pick" ? "No new orders. Confirmed orders appear here with their stock reserved." : "Nothing here."}</Empty> : (
        <div className="rh-parcels">
          {groups.map(({ g, ref, orderStatus, holdReason, placedAt, city, district, items, shipment }) => {
            const late = g.dueBy && g.status !== "dispatched" && g.dueBy.getTime() < now;
            const held = orderStatus === "on_hold", photo = photos.get(items[0]?.id);
            return (
              <article key={g.id} className="rh-parcel" aria-labelledby={`g-${g.id}`}>
                {photo ? <img src={`/media/products/${photo}-sm.webp`} alt="" width={116} height={116} loading="lazy" /> : <span className="rh-ph0"><Icon id="box" size={30} /></span>}
                <div>
                  <ul>
                    {items.map((i) => <li key={i.id}><b>{i.qty} × {i.name}{i.option && ` · ${i.option}`}</b><small>{i.sku}{i.from.map((f) => <span className="rh-dotted" key={f.warehouse}>{`${f.qty} from ${f.warehouse}`}</span>)}</small></li>)}
                  </ul>
                  <h2 id={`g-${g.id}`}><Link href={`/supplier/orders/${g.id}`}>{ref}</Link>{(g.number > 1 || tab === "dispatched") && <span className="rh-dotted">{`parcel ${g.number}`}</span>}</h2>
                  <p><span>{`Ordered ${day(placedAt)}`}</span><span className="rh-dotted">{`to ${city}, ${district}`}</span></p>
                  {tab !== "dispatched" && <p data-late={late || undefined}>{g.dueBy ? (late ? `Overdue: was due ${day(g.dueBy)}` : `Dispatch by ${day(g.dueBy)}`) : "No dispatch target set"}</p>}
                  {shipment && <p><span>{shipment.courier}</span><span className="rh-dotted">waybill</span> <b>{shipment.tracking}</b>{shipment.status === "booked" ? <span className="rh-dotted">booked, not handed over</span> : g.dispatchedAt ? <span className="rh-dotted">{`handed over ${day(g.dispatchedAt)}`}</span> : null}</p>}
                  {held && <p className="rh-msg" role="note"><span>On hold</span>: <span>{holdReason}</span>. <span>Don&apos;t send it until the reseller resumes it.</span></p>}
                  {tab === "dispatched" ? <GroupPill status={g.status} /> : <ParcelSteps status={g.status} />}
                </div>
                <div className="rh-parcel__acts">
                  <ParcelStep id={g.id} status={g.status} booked={!!shipment} held={held} />
                  <Link className="rh-btn rh-btn--line rh-btn--sm" href={`/supplier/orders/${g.id}/slip`} target="_blank">Packing slip</Link>
                  {shipment && <Link className="rh-btn rh-btn--line rh-btn--sm" href={`/supplier/orders/${g.id}/waybill`} target="_blank">Waybill</Link>}
                  <Link className="rh-btn rh-btn--line rh-btn--sm" href={`/supplier/orders/${g.id}`}>Details</Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
