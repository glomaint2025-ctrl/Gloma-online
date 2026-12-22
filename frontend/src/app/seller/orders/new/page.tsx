import type { Metadata } from "next";
import Link from "next/link";
import ManualOrderForm from "@/components/seller/ManualOrderForm";
import { sellerContext } from "@/server/auth/current";
import { bankDetails, deliverySettings, manualOrderOptions } from "@/server/orders/service";
import { getAccountBalances } from "@/server/finance/service";

export const metadata: Metadata = { title: "New order" };

export default async function NewOrder() {
  const { actor, shop, db } = await sellerContext();
  if (!shop) return <div className="d-card"><div className="s-empty"><h2>No shop yet</h2><p>Your account has no shop. Contact Gloma Online.</p></div></div>;
  if (shop.status !== "approved") return <div className="d-card"><div className="s-empty"><h2>Not yet</h2><p>You can add orders once Gloma Online has approved your shop.</p></div></div>;
  const [options, s, bal, bank] = await Promise.all([manualOrderOptions(db, actor, shop.id), deliverySettings(db), getAccountBalances(db, "shop", shop.id), bankDetails(db)]);
  return (
    <>
      <p style={{ marginBottom: ".8rem" }}><Link href="/seller/orders" className="d-link-btn">← All orders</Link></p>
      <div className="d-top">
        <div>
          <p className="s-label">Manual order</p>
          <h1>New order</h1>
          <p>For orders you took on WhatsApp, Facebook, Instagram, TikTok, by phone or in person. Products come from your shop.</p>
        </div>
      </div>
      <ManualOrderForm shopId={shop.id} options={options} delivery={s.costCents !== null && s.chargeCents !== null ? { costCents: s.costCents, chargeCents: s.chargeCents } : null} balanceCents={bal.availableCents} bank={bank} />
    </>
  );
}
