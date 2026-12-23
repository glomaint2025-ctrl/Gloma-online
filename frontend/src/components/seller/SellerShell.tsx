"use client";

import { createContext, useContext } from "react";
import TopShell from "@/components/ui/TopShell";

export type SellerAccount = { name: string; email: string; shop: { name: string; handle: string; status: string; logo?: string | null; color?: string | null } | null; toConfirm: number };

const nav = (toConfirm: number) => [
  { href: "/seller", label: "Overview", icon: "dash" },
  { href: "/seller/orders", label: "Orders", icon: "truck", count: toConfirm },
  { href: "/shop", label: "Find products", icon: "search" },
  { href: "/seller/products", label: "My products", icon: "box" },
  { href: "/seller/payouts", label: "Payouts", icon: "wallet" },
  { href: "/seller/shop", label: "My shop", icon: "store" },
  { href: "/seller/ai", label: "AI Studio", icon: "sparkle", group: "More" },
  { href: "/seller/details", label: "My details", icon: "user", group: "More" },
];

/** The pages shown as photos in the phone menu. */
const PHOTOS = [
  { href: "/shop", img: "/showcase/headphones.webp" },
  { href: "/seller/products", img: "/products/smartwatch-sm.webp" },
  { href: "/seller/shop", img: "/products/perfume-sm.webp" },
];

const AccountCtx = createContext<SellerAccount | null>(null);
/** The signed-in seller (name, email, shop) for components inside the seller hub. */
export const useSellerAccount = () => useContext(AccountCtx);

export default function SellerShell({ account, children }: { account: SellerAccount; children: React.ReactNode }) {
  const NAV = nav(account.toConfirm).map((n) => ({ ...n, countLabel: n.count ? `${n.count} awaiting approval` : undefined }));
  return (
    <AccountCtx.Provider value={account}>
      <div className="rh">
      <TopShell area="Reseller hub" root="/seller" nav={NAV} help="/seller/help" photos={PHOTOS}
        cta={account.shop?.status === "approved" ? { href: "/seller/orders/new", label: "New order" } : undefined}
        place={{ name: account.shop?.name ?? "Reseller hub", sub: account.shop ? `/s/${account.shop.handle}` : undefined }}
        user={{ name: account.name, email: account.email, logo: account.shop?.logo }}
        banner={account.shop?.status === "pending_approval" ? (
          <div className="d-banner" role="status">
            <span className="s-demo">Awaiting approval</span>
            <span>Gloma Online is reviewing your shop. You can look around; customers can&apos;t see your shop yet.</span>
          </div>
        ) : undefined}>
        {children}
      </TopShell>
      </div>
    </AccountCtx.Provider>
  );
}
