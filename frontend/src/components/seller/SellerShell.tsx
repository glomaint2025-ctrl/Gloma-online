"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Logo from "@/components/ui/Logo";
import { Icon } from "@/components/ui/Icons";
import { signOutAction } from "@/server/auth/actions";

export type SellerAccount = { name: string; email: string; shop: { name: string; handle: string; status: string } | null; toConfirm: number };

const nav = (toConfirm: number) => [
  { href: "/seller", label: "Overview", icon: "dash" },
  { href: "/seller/orders", label: "Orders", icon: "truck", count: toConfirm },
  { href: "/shop", label: "Find products", icon: "search" },
  { href: "/seller/products", label: "My products", icon: "box" },
  { href: "/seller/payouts", label: "Payouts", icon: "wallet" },
  { href: "/seller/ai", label: "AI Studio", icon: "sparkle" },
  { href: "/seller/shop", label: "My shop", icon: "store" },
];

const AccountCtx = createContext<SellerAccount | null>(null);
/** The signed-in seller (name, email, shop) for components inside the seller hub. */
export const useSellerAccount = () => useContext(AccountCtx);

export default function SellerShell({ account, children }: { account: SellerAccount; children: React.ReactNode }) {
  const path = usePathname();
  const NAV = nav(account.toConfirm);
  const tabs = useRef<HTMLElement>(null);
  // On a phone the sections scroll sideways: keep the current one in view.
  useEffect(() => {
    const bar = tabs.current, cur = bar?.querySelector<HTMLElement>("[aria-current]");
    if (bar && cur) bar.scrollLeft = cur.offsetLeft - (bar.clientWidth - cur.offsetWidth) / 2;
  }, [path]);
  const isCur = (href: string) => (href === "/seller" ? path === href : path.startsWith(href));

  return (
    <AccountCtx.Provider value={account}>
    <div className="d-shell">
      <aside className="d-side" aria-label="Reseller hub">
        <Link href="/" aria-label="Gloma Online home"><Logo tone="light" /></Link>
        <div className="d-side__shop">
          <b>{account.shop?.name ?? "No shop yet"}</b>
          {account.shop && <span>/s/{account.shop.handle}</span>}
        </div>
        <nav className="d-nav" aria-label="Reseller sections">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={isCur(n.href) ? "page" : undefined}>
              <Icon id={n.icon} size={19} /> {n.label}
              {n.count ? <span className="c" aria-label={`${n.count} awaiting approval`}>{n.count}</span> : null}
            </Link>
          ))}
        </nav>
        <div className="d-side__foot d-nav">
          <div className="d-user"><b>{account.name}</b>{account.email}</div>
          <form action={signOutAction}>
            <button type="submit" className="d-signout"><Icon id="logout" size={19} /> Sign out</button>
          </form>
        </div>
      </aside>

      <div style={{ minWidth: 0 }}>
        <div className="d-mob">
          <Link href="/" aria-label="Gloma Online home"><Logo tone="light" /></Link>
          <form action={signOutAction} style={{ marginLeft: "auto" }}><button type="submit" style={{ fontSize: ".85rem", fontWeight: 600, marginLeft: ".9rem" }}>Sign out</button></form>
        </div>
        <nav ref={tabs} className="d-tabs" aria-label="Reseller sections">
          {NAV.map((n) => <Link key={n.href} href={n.href} aria-current={isCur(n.href) ? "page" : undefined}>{n.label}</Link>)}
        </nav>
        <main id="main" className="d-main">
          {account.shop?.status === "pending_approval" && (
            <div className="d-banner" role="status">
              <span className="s-demo">Awaiting approval</span>
              <span>Gloma Online is reviewing your shop. You can look around; customers can&apos;t see your shop yet.</span>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
    </AccountCtx.Provider>
  );
}
