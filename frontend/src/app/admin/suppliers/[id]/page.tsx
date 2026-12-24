import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePermission } from "@/server/auth/session";
import { actorOf } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { getSupplier } from "@/server/supplier/service";
import { adminProducts } from "@/server/catalog/service";
import ProductTiles from "@/components/admin/ProductTiles";
import { SupplierDecisions } from "@/components/admin/ReviewDecisions";
import { Empty, fmtBytes, fmtDateTime, PageHead, Status } from "@/components/admin/ui";

export const metadata = { title: "Supplier" };
const KIND: Record<string, string> = { business_registration: "Business registration", owner_nic: "Owner's NIC", bank_proof: "Bank proof", other: "Other" };

export default async function SupplierDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const auth = await requirePermission("suppliers.review", "/admin/suppliers");
  const db = await getDb();
  const [data, { items }] = await Promise.all([getSupplier(db, actorOf(auth), id), adminProducts(db, actorOf(auth), "all", id)]);
  if (!data) notFound();
  const { org, docs } = data;
  return (
    <>
      <PageHead kicker="Suppliers" title={org.name} lead={<>Status: <Status value={org.status} />{org.reviewedAt && <> · last decision {fmtDateTime(org.reviewedAt)}</>}</>}
        actions={<><a className="p-btn p-btn--line" href="#details">Details</a><Link className="p-btn p-btn--line" href="/admin/suppliers">All suppliers</Link></>} />
      <ProductTiles empty="This supplier has not added any products yet." items={items.map((p) => ({
        id: p.id, name: p.name, meta: p.category, cover: p.cover, tag: <Status value={p.status} />, price: p.retailCents, priceLabel: "Retail price",
        cells: [["Supplier price", p.costCents], ["Company price", p.companyCents]], stock: p.stock,
      }))} />
      <div className="p-grid" id="details" style={{ scrollMarginTop: "7rem" }}>
        <div>
          <section className="p-card"><h2>Business</h2>
            <dl className="p-dl">
              <dt>Registered name</dt><dd>{org.legalName ?? "—"}</dd>
              <dt>Registration no.</dt><dd>{org.registrationNo ?? "—"}</dd>
              <dt>District</dt><dd>{org.district ?? "—"}</dd>
              <dt>Address</dt><dd>{org.address ?? "—"}</dd>
              <dt>Owner</dt><dd>{org.ownerName ?? "—"}</dd>
              <dt>Contact</dt><dd>{org.contactEmail} · {org.contactPhone}</dd>
              <dt>Delivery</dt><dd>{org.fulfilment === "supplier_direct" ? "Ships from own warehouse" : org.fulfilment === "gloma_fulfilment" ? "Stores stock at Gloma warehouse" : "—"}</dd>
              {org.fulfilment === "supplier_direct" && <><dt>Warehouse</dt><dd>{org.warehouseAddress ?? "—"}{org.warehouseDistrict ? `, ${org.warehouseDistrict}` : ""}</dd></>}
              <dt>Agreement</dt><dd>{org.agreementAcceptedAt ? `Accepted ${fmtDateTime(org.agreementAcceptedAt)} (${org.agreementVersion})` : "—"}</dd>
              <dt>Applied</dt><dd>{fmtDateTime(org.createdAt)}</dd>
              {org.statusReason && <><dt>Last reason</dt><dd>{org.statusReason}</dd></>}
            </dl>
          </section>
          <section className="p-card"><h2>Documents</h2>
            {docs.length === 0 ? <Empty>No documents uploaded.</Empty> : (
              <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: ".5rem" }}>
                {docs.map((d) => <li key={d.id}><b>{KIND[d.kind]}</b>: <a href={`/media/documents/${d.id}`} target="_blank" rel="noopener" style={{ textDecoration: "underline" }}>{d.fileName}</a> <span style={{ color: "var(--muted)" }}>· {fmtBytes(d.bytes)} · {fmtDateTime(d.createdAt)}</span></li>)}
              </ul>
            )}
            <p style={{ fontSize: ".82rem", color: "var(--muted)", marginTop: ".8rem" }}>Opening a document is recorded in the audit log.</p>
          </section>
        </div>
        <aside className="p-card"><h2>Decision</h2>
          {org.status === "pending_verification" && <p className="qr-note">The supplier has not submitted documents yet.</p>}
          <SupplierDecisions id={org.id} status={org.status} />
        </aside>
      </div>
    </>
  );
}
