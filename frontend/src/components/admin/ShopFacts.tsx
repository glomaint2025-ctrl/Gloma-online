import type { listShops } from "@/server/admin/service";
import { fmtDateTime } from "./ui";

/** A reseller's shop, owner and bank name, for the quick review and their own page. */
export default function ShopFacts({ s }: { s: Awaited<ReturnType<typeof listShops>>[number] }) {
  return (
    <>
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
    </>
  );
}
