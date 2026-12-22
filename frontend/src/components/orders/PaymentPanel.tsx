import { ActionForm } from "@/components/admin/ActionForm";
import { Icon } from "@/components/ui/Icons";
import { checkPaymentAction } from "@/server/orders/actions";
import { formatLkr } from "@/server/lib/money";

type O = { id: string; paymentMethod: string; paymentStatus: string; totalCents: number; paymentReference: string | null; paymentSlipKey: string | null; paymentSlipType: string | null; status: string };

const STATE: Record<string, [string, string]> = {
  paid: ["good", "Paid"], pending_payment: ["wait", "Waiting for Gloma Online to check the slip"], failed: ["bad", "Not accepted"], refunded: ["wait", "Refunded to the reseller's earnings"],
};

/** Orders the reseller paid for up front: how they paid, the slip, and (for staff) accept or turn down. */
export default function PaymentPanel({ o, staff }: { o: O; staff: boolean }) {
  if (o.paymentMethod === "cod") return null;
  const [tone, label] = STATE[o.paymentStatus] ?? ["wait", o.paymentStatus];
  const waiting = staff && o.paymentMethod === "bank_transfer" && o.paymentStatus === "pending_payment" && o.status !== "cancelled";
  return (
    <section className="o-card pp" data-tone={tone} aria-labelledby="pp-h">
      <header>
        <span className="pp-ic"><Icon id={o.paymentMethod === "balance" ? "wallet" : "receipt"} size={20} /></span>
        <div><h2 id="pp-h">{o.paymentMethod === "balance" ? "Paid from the reseller's earnings" : "Paid by bank transfer"}</h2><p>{formatLkr(o.totalCents)} · the courier collects nothing</p></div>
        <span className="pp-tag">{label}</span>
      </header>
      {o.paymentMethod === "bank_transfer" && (
        <div className="pp-slip">
          {o.paymentSlipKey && (o.paymentSlipType?.startsWith("image/")
            ? <a href={`/media/slips/${o.id}`} target="_blank" rel="noopener"><img src={`/media/slips/${o.id}`} alt="Bank slip" /></a>
            : <a className="s-btn s-btn--line s-btn--sm" href={`/media/slips/${o.id}`} target="_blank" rel="noopener"><Icon id="receipt" size={15} /> Open the slip (PDF)</a>)}
          {o.paymentReference && <p>Reference: <b className="mono">{o.paymentReference}</b></p>}
        </div>
      )}
      {waiting && (
        <div className="pp-acts">
          <p className="o-sub">Check the money reached Gloma Online&apos;s account. The order can be approved only after you accept.</p>
          <ActionForm action={checkPaymentAction} className="pp-form">
            <input type="hidden" name="orderId" value={o.id} />
            <input name="reason" maxLength={300} placeholder="Note (needed to turn it down), e.g. no money received" aria-label="Note" />
            <div className="pp-btns">
              <button className="p-btn" type="submit" name="decision" value="accept"><Icon id="check" size={15} /> Money received</button>
              <button className="p-btn p-btn--line" type="submit" name="decision" value="reject">Turn down and cancel</button>
            </div>
          </ActionForm>
        </div>
      )}
    </section>
  );
}
