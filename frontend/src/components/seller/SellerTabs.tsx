"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/Icons";

/** Phones: the four pages a reseller uses every day along the bottom, with "new order" in the middle. */
export default function SellerTabs({ toConfirm, canAdd }: { toConfirm: number; canAdd: boolean }) {
  const path = usePathname();
  const tab = (href: string, label: string, icon: string, on: boolean, n = 0) => (
    <Link href={href} aria-current={on ? "page" : undefined}>
      <span><Icon id={icon} size={22} />{n > 0 && <i aria-label={`${n} awaiting approval`}>{n}</i>}</span>{label}
    </Link>
  );
  return (
    <nav className="rh-tabs" aria-label="Quick menu">
      {tab("/seller", "Home", "home", path === "/seller")}
      {tab("/seller/orders", "Orders", "receipt", path.startsWith("/seller/orders") && path !== "/seller/orders/new", toConfirm)}
      {canAdd ? <Link className="rh-tabs__add" href="/seller/orders/new" aria-label="New order"><Icon id="plus" size={26} /></Link>
        : <Link className="rh-tabs__add" href="/shop" aria-label="Find products"><Icon id="search" size={24} /></Link>}
      {tab("/seller/products", "Products", "box", path.startsWith("/seller/products") || path.startsWith("/shop"))}
      {tab("/seller/payouts", "Money", "wallet", path.startsWith("/seller/payouts"))}
    </nav>
  );
}
