"use client";

import { createContext, useContext } from "react";
import TopShell from "@/components/ui/TopShell";

export type SellerAccount = { name: string; email: string; shop: { name: string; handle: string; status: string; logo?: string | null; color?: string | null } | null; toConfirm: number; unread: number };

const nav = (toConfirm: number, unread: number) => [
  { href: "/seller", label: "Overview", icon: "dash" },
  { href: "/seller/orders", label: "Orders", icon: "truck", count: toConfirm, countLabel: `${toConfirm} awaiting approval` },
  { href: "/shop", label: "Find products", icon: "search" },
  { href: "/seller/products", label: "My products", icon: "box" },
  { href: "/seller/messages", label: "Messages", icon: "chat", count: unread, countLabel: `${unread} new` },
  { href: "/seller/payouts", label: "Payouts", icon: "wallet" },
  { href: "/seller/shop", label: "My shop", icon: "store", group: "More" },
  { href: "/seller/ai", label: "AI Studio", icon: "sparkle", group: "More" },
  { href: "/seller/details", label: "My details", icon: "user", group: "More" },
];

const AccountCtx = createContext<SellerAccount | null>(null);
/** The signed-in seller (name, email, shop) for components inside the seller hub. */
export const useSellerAccount = () => useContext(AccountCtx);

export default function SellerShell({ account, children }: { account: SellerAccount; children: React.ReactNode }) {
  const NAV = nav(account.toConfirm, account.unread);
  return (
    <AccountCtx.Provider value={account}>
      <div className="rh">
      <TopShell area="Reseller hub" root="/seller" nav={NAV} help="/seller/help"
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
