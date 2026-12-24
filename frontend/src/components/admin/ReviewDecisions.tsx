/** Approve / reject / suspend buttons for a supplier or a reseller shop, used on the lists and the detail page. */
import { reviewSupplierAction } from "@/server/supplier/actions";
import { reviewShopAction } from "@/server/admin/actions";
import { ActionForm, FieldError } from "./ActionForm";

type D = { key: string; label: string; tone?: "bad"; reason?: boolean; confirm?: string };

export const SUPPLIER_DECISIONS: Record<string, D[]> = {
  pending_verification: [{ key: "approve", label: "Approve (no documents yet)", confirm: "Approve this supplier before they upload documents?" }],
  under_review: [{ key: "approve", label: "Approve supplier", confirm: "Approve this supplier? They can sign in and add products straight away." }, { key: "reject", label: "Ask for changes", tone: "bad", reason: true }],
  approved: [{ key: "suspend", label: "Suspend", tone: "bad", reason: true }],
  suspended: [{ key: "reinstate", label: "Reinstate" }],
};
const SHOP_DECISIONS: Record<string, D[]> = {
  pending_approval: [{ key: "approve", label: "Approve shop", confirm: "Approve this shop? The reseller can sign in and sell straight away." }, { key: "suspend", label: "Suspend", tone: "bad", reason: true }],
  approved: [{ key: "suspend", label: "Suspend", tone: "bad", reason: true }],
  suspended: [{ key: "reinstate", label: "Reinstate" }],
};

function Forms({ list, kind, id, who }: { list: D[]; kind: "supplier" | "shop"; id: string; who: string }) {
  if (!list.length) return <p className="qr-note">No decision available in this status.</p>;
  const plain = list.filter((d) => !d.reason);
  const withReason = list.filter((d) => d.reason);
  const hidden = kind === "supplier" ? <input type="hidden" name="organizationId" value={id} /> : <input type="hidden" name="shopId" value={id} />;
  const action = kind === "supplier" ? reviewSupplierAction : reviewShopAction;
  const ok = kind === "supplier" ? "Saved. The supplier has been emailed." : "Saved. The reseller has been emailed.";
  return (
    <div className="qr-decide">
      {plain.map((d) => (
        <ActionForm key={d.key} action={action} success={ok} className="qr-form" confirmText={d.confirm} confirmYes="Yes, approve">
          {hidden}<input type="hidden" name="decision" value={d.key} />
          <button className="p-btn qr-go" type="submit"><span aria-hidden="true">✓</span> {d.label}</button>
        </ActionForm>
      ))}
      {withReason.map((d) => (
        <details key={d.key} className="qr-more">
          <summary>{d.label}…</summary>
          <ActionForm action={action} success={ok} className="qr-form">
            {hidden}<input type="hidden" name="decision" value={d.key} />
            <div className="s-field"><label htmlFor={`r-${d.key}-${id}`}>Reason ({who} sees this)</label><textarea id={`r-${d.key}-${id}`} name="reason" rows={3} maxLength={1000} /><FieldError name="reason" /></div>
            <button className="p-btn p-btn--bad" type="submit">{d.label}</button>
          </ActionForm>
        </details>
      ))}
    </div>
  );
}

export function SupplierDecisions({ id, status }: { id: string; status: string }) {
  return <Forms list={SUPPLIER_DECISIONS[status] ?? []} kind="supplier" id={id} who="the supplier" />;
}
export function ShopDecisions({ id, status }: { id: string; status: string }) {
  return <Forms list={SHOP_DECISIONS[status] ?? []} kind="shop" id={id} who="the reseller" />;
}
