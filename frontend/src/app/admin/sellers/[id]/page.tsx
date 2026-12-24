import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePermission } from "@/server/auth/session";
import { actorOf } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { listShops } from "@/server/admin/service";
import { shopListingsForStaff, type ListingIssue } from "@/server/marketplace/service";
import ProductTiles from "@/components/admin/ProductTiles";
import ShopFacts from "@/components/admin/ShopFacts";
import { ShopDecisions } from "@/components/admin/ReviewDecisions";
import { fmtDate, PageHead, Status } from "@/components/admin/ui";

export const metadata = { title: "Reseller" };
const WHY: Record<ListingIssue, string> = {
  unavailable: "No longer available", no_smart_price: "No company price", missing_price: "No price set", price_below_minimum: "Price too low", out_of_stock: "Out of stock",
};

/** One reseller: the products in their shop with the prices they set, then who they are. */
export default async function ResellerDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const auth = await requirePermission("sellers.review", "/admin/sellers");
  const db = await getDb();
  const [[s], listings] = await Promise.all([listShops(db, actorOf(auth), undefined, id), shopListingsForStaff(db, actorOf(auth), id)]);
  if (!s) notFound();
  return (
    <>
      <PageHead kicker="Resellers" title={s.name} lead={<>{s.owner} · <Status value={s.status} /> · <span>Opened</span> {fmtDate(s.createdAt)}</>}
        actions={<>{s.status === "approved" && <a className="p-btn" href={`/s/${s.handle}`} target="_blank" rel="noopener">Open shop</a>}<a className="p-btn p-btn--line" href="#details">Details</a><Link className="p-btn p-btn--line" href="/admin/sellers">All resellers</Link></>} />
      <ProductTiles empty="This reseller has not added any products yet." items={listings.map((l) => {
        const priced = l.rows.filter((r) => r.priceCents !== null);
        const r = priced.length ? priced.reduce((a, b) => (b.priceCents! < a.priceCents! ? b : a)) : null; // the cheapest option
        const why = l.issues[0];
        return {
          id: l.listing.productId, name: l.listing.title || l.productName, meta: l.product?.supplierName ?? null, cover: l.product?.images[0] ?? null,
          tag: <span className="gx-tag" data-tone={why ? (l.visible ? "warn" : "bad") : "ok"}>{why ? WHY[why] : "In their shop"}</span>,
          price: r?.priceCents ?? null, priceLabel: "Their price",
          cells: [["Company price", r?.variant.smartCents ?? null], ["Their profit", r?.profitCents ?? null]],
          stock: l.product ? l.product.variants.reduce((n, v) => n + v.stock, 0) : null,
        };
      })} />
      <div className="p-grid" id="details" style={{ scrollMarginTop: "7rem" }}>
        <div className="p-card"><ShopFacts s={s} /></div>
        <aside className="p-card"><h2>Decision</h2><ShopDecisions id={s.id} status={s.status} /></aside>
      </div>
    </>
  );
}
