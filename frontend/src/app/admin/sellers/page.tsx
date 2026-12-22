import { requirePermission } from "@/server/auth/session";
import { actorOf } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { listShops } from "@/server/admin/service";
import { Empty, fmtDate, fmtDateTime, PageHead, Status, Tabs } from "@/components/admin/ui";
import QuickReview from "@/components/admin/QuickReview";
import { ShopDecisions } from "@/components/admin/ReviewDecisions";

export const metadata = { title: "Resellers" };
const FILTERS = [["", "All"], ["pending_approval", "Awaiting approval"], ["approved", "Approved"], ["suspended", "Suspended"]] as const;

export default async function Sellers({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status = "" } = await searchParams;
  const auth = await requirePermission("sellers.review", "/admin/sellers");
  const rows = await listShops(await getDb(), actorOf(auth), FILTERS.some(([k]) => k === status) ? status || undefined : undefined);
  const waiting = rows.filter((r) => r.status === "pending_approval").length;
  return (
    <>
      <PageHead kicker="Admin" title="Reseller shops" lead={waiting ? <><b>{waiting}</b> waiting for approval. Open one to check the details and approve it here.</> : "New shops wait for approval unless automatic approval is switched on (SELLER_AUTO_APPROVE)."} />
      <Tabs current={status} items={FILTERS.map(([k, l]) => ({ key: k, label: l, href: k ? `/admin/sellers?status=${k}` : "/admin/sellers" }))} />
      {rows.length === 0 ? <Empty>No shops here.</Empty> : (
        <div className="p-scroll"><table className="p-table qr-table">
          <thead><tr><th>Shop</th><th>Owner</th><th>Status</th><th>District</th><th>Opened</th><th><span className="sr-only">Review</span></th></tr></thead>
          <tbody>{rows.map((s) => (
            <tr key={s.id} data-wait={s.status === "pending_approval" || undefined}>
              <td><b>{s.name}</b><small className="qr-cell-sub mono">/s/{s.handle}</small></td>
              <td>{s.owner}<small className="qr-cell-sub">{s.email}</small></td>
              <td><Status value={s.status} /></td>
              <td>{s.district ?? "—"}</td>
              <td style={{ whiteSpace: "nowrap" }}>{fmtDate(s.createdAt)}</td>
              <td className="qr-cell-act">
                <QuickReview title={s.name} primary={s.status === "pending_approval"} sub={<><Status value={s.status} /> · opened {fmtDate(s.createdAt)}</>}>
                  <section className="qr-sec"><h3>Shop</h3>
                    <dl className="p-dl">
                      <dt>Shop link</dt><dd><a href={`/s/${s.handle}`} target="_blank" rel="noopener">/s/{s.handle}</a></dd>
                      <dt>Business name</dt><dd>{s.businessName || "—"}</dd>
                      <dt>Sells on</dt><dd>{s.channels?.length ? s.channels.join(", ") : "—"}</dd>
                    </dl>
                  </section>
                  <section className="qr-sec"><h3>Owner</h3>
                    <dl className="p-dl">
                      <dt>Name</dt><dd>{s.owner}</dd>
                      <dt>NIC</dt><dd className="mono">{s.nic ?? "—"}</dd>
                      <dt>Date of birth</dt><dd>{s.dateOfBirth ?? "—"}</dd>
                      <dt>Email</dt><dd><a href={`mailto:${s.email}`}>{s.email}</a> {s.emailVerifiedAt ? <span className="qr-tag qr-tag--ok">verified</span> : <span className="qr-tag">not verified</span>}</dd>
                      <dt>Phone</dt><dd>{s.phone ? <a href={`tel:${s.phone}`}>{s.phone}</a> : "—"}</dd>
                      <dt>Address</dt><dd>{[s.address, s.district].filter(Boolean).join(", ") || "—"}</dd>
                      <dt>Agreement</dt><dd>{s.termsAcceptedAt ? `Accepted ${fmtDateTime(s.termsAcceptedAt)}` : "—"}</dd>
                    </dl>
                  </section>
                  <section className="qr-sec"><h3>Bank</h3>
                    {s.bankName ? <dl className="p-dl"><dt>Bank</dt><dd>{s.bankName}, {s.branchName}</dd><dt>Account name</dt><dd>{s.accountName}</dd></dl> : <p className="qr-note">No bank account given.</p>}
                  </section>
                  <section className="qr-sec qr-sec--act"><h3>Decision</h3><ShopDecisions id={s.id} status={s.status} /></section>
                </QuickReview>
              </td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}
