import Link from "next/link";
import { requirePermission } from "@/server/auth/session";
import { actorOf } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { listSuppliers, supplierReviewExtras } from "@/server/supplier/service";
import { Empty, fmtBytes, fmtDate, fmtDateTime, PageHead, Status, Tabs } from "@/components/admin/ui";
import QuickReview from "@/components/admin/QuickReview";
import { SupplierDecisions } from "@/components/admin/ReviewDecisions";

export const metadata = { title: "Suppliers" };
const FILTERS = [["", "All"], ["under_review", "To review"], ["pending_verification", "New, no documents"], ["approved", "Approved"], ["rejected", "Rejected"], ["suspended", "Suspended"]] as const;
const KIND: Record<string, string> = { business_registration: "Business registration", owner_nic: "Owner's NIC", bank_proof: "Bank proof", other: "Other" };
const WAITING = new Set(["under_review", "pending_verification"]);

export default async function Suppliers({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status = "" } = await searchParams;
  const auth = await requirePermission("suppliers.review", "/admin/suppliers");
  const db = await getDb();
  const actor = actorOf(auth);
  const rows = await listSuppliers(db, actor, FILTERS.some(([k]) => k === status) ? status || undefined : undefined);
  const { docs, banks } = await supplierReviewExtras(db, actor, rows.map((r) => r.id));
  const waiting = rows.filter((r) => r.status === "under_review").length;
  return (
    <>
      <PageHead kicker="Admin" title="Suppliers" lead={waiting ? <><b>{waiting}</b> waiting for your review. Open one to check the details and approve it here.</> : "Applications waiting for review are listed first."} />
      <Tabs current={status} items={FILTERS.map(([k, l]) => ({ key: k, label: l, href: k ? `/admin/suppliers?status=${k}` : "/admin/suppliers" }))} />
      {rows.length === 0 ? <Empty>No suppliers here.</Empty> : (
        <div className="p-scroll"><table className="p-table qr-table">
          <thead><tr><th>Supplier</th><th>Status</th><th>District</th><th>Contact</th><th>Updated</th><th><span className="sr-only">Review</span></th></tr></thead>
          <tbody>{rows.map((o) => {
            const d = docs.get(o.id) ?? [];
            const bank = banks.get(o.id);
            return (
              <tr key={o.id} data-wait={WAITING.has(o.status) || undefined}>
                <td><Link href={`/admin/suppliers/${o.id}`}>{o.name}{o.ownerName && <small className="qr-cell-sub">{o.ownerName}</small>}</Link></td>
                <td><Status value={o.status} /></td>
                <td>{o.district ?? "—"}</td>
                <td>{o.contactEmail}{o.contactPhone && <small className="qr-cell-sub">{o.contactPhone}</small>}</td>
                <td style={{ whiteSpace: "nowrap" }}>{fmtDate(o.updatedAt)}</td>
                <td className="qr-cell-act">
                  <QuickReview title={o.name} primary={o.status === "under_review"} sub={<><Status value={o.status} /> · applied {fmtDate(o.createdAt)}</>}>
                    <section className="qr-sec"><h3>Business</h3>
                      <dl className="p-dl">
                        <dt>Registered name</dt><dd>{o.legalName || "—"}</dd>
                        <dt>Registration no.</dt><dd>{o.registrationNo || "—"}</dd>
                        <dt>District</dt><dd>{o.district ?? "—"}</dd>
                        <dt>Address</dt><dd>{o.address ?? "—"}</dd>
                        <dt>Delivery</dt><dd>{o.fulfilment === "supplier_direct" ? `Ships from own warehouse${o.warehouseAddress ? ` · ${o.warehouseAddress}${o.warehouseDistrict ? `, ${o.warehouseDistrict}` : ""}` : ""}` : o.fulfilment === "gloma_fulfilment" ? "Stores stock at Gloma warehouse" : "Not chosen yet"}</dd>
                      </dl>
                    </section>
                    <section className="qr-sec"><h3>Owner</h3>
                      <dl className="p-dl">
                        <dt>Name</dt><dd>{o.ownerName ?? "—"}</dd>
                        <dt>Email</dt><dd>{o.contactEmail ? <a href={`mailto:${o.contactEmail}`}>{o.contactEmail}</a> : "—"}</dd>
                        <dt>Phone</dt><dd>{o.contactPhone ? <a href={`tel:${o.contactPhone}`}>{o.contactPhone}</a> : "—"}</dd>
                        <dt>Agreement</dt><dd>{o.agreementAcceptedAt ? `Accepted ${fmtDateTime(o.agreementAcceptedAt)}` : "—"}</dd>
                      </dl>
                    </section>
                    <section className="qr-sec"><h3>Bank</h3>
                      {bank ? <dl className="p-dl"><dt>Bank</dt><dd>{bank.bankName}, {bank.branchName}</dd><dt>Account name</dt><dd>{bank.accountName}</dd></dl> : <p className="qr-note">No bank account given.</p>}
                    </section>
                    <section className="qr-sec"><h3>Documents <span className="qr-count">{d.length}</span></h3>
                      {d.length === 0 ? <p className="qr-note">No documents uploaded yet.</p> : (
                        <ul className="qr-docs">{d.map((x) => (
                          <li key={x.id}><a href={`/media/documents/${x.id}`} target="_blank" rel="noopener"><span className="qr-doc-ic" aria-hidden="true">📄</span><span><b>{KIND[x.kind]}</b><small>{x.fileName} · {fmtBytes(x.bytes)}</small></span></a></li>
                        ))}</ul>
                      )}
                      <p className="qr-note">Opening a document is recorded in the audit log.</p>
                    </section>
                    {o.statusReason && <p className="qr-note"><b>Last reason:</b> {o.statusReason}</p>}
                    <section className="qr-sec qr-sec--act"><h3>Decision</h3><SupplierDecisions id={o.id} status={o.status} /></section>
                    <Link className="qr-full" href={`/admin/suppliers/${o.id}`}>See their products →</Link>
                  </QuickReview>
                </td>
              </tr>
            );
          })}</tbody>
        </table></div>
      )}
    </>
  );
}
