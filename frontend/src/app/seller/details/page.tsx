import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { sellerContext } from "@/server/auth/current";
import { sellerProfiles } from "@/server/db/schema";
import { SellerDetailsForm } from "@/components/account/DetailsForms";

export const metadata: Metadata = { title: "My details" };

export default async function SellerDetailsPage() {
  const { auth, db } = await sellerContext();
  const [p] = await db.select().from(sellerProfiles).where(eq(sellerProfiles.userId, auth.user.id));
  return (
    <>
      <div className="d-top">
        <div>
          <h1>My details</h1>
          <p>Keep your NIC, address and selling places up to date. Gloma Online uses these to check payouts.</p>
        </div>
      </div>
      <SellerDetailsForm initial={{ nic: p?.nic ?? "", address: p?.address ?? "", district: p?.district ?? "", sellChannels: p?.sellChannels ?? [] }} />
    </>
  );
}
