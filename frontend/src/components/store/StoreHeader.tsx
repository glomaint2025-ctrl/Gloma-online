"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import Logo from "@/components/ui/Logo";
import { ArrowRight, Icon } from "@/components/ui/Icons";
import { useStore } from "@/store/state";
import { signOutAction } from "@/server/auth/actions";

const NAV = [
  { href: "/shop", label: "Catalogue" },
  { href: "/shop?origin=local", label: "Locally made" },
];

export default function StoreHeader() {
  const { count, setDrawer, seller, setSeller, ready, canSeeSmart, canBrowse, shop: lastShop } = useStore();
  const path = usePathname();
  // Tracking belongs to Gloma Online, not to whichever shop this browser opened last: the order may be from another one.
  const tracking = path === "/track" || path.startsWith("/orders/");
  const shop = tracking ? null : lastShop;
  // Resellers and staff search the catalogue; a customer searches the shop they came to.
  const home = canBrowse ? "/shop" : shop ? `/s/${shop.handle}` : null;
  const nav = canBrowse ? NAV : [...(shop ? [{ href: `/s/${shop.handle}`, label: "All products" }] : [tracking ? { href: "/", label: "Home" } : { href: "/create-shop", label: "Sell with us" }]), { href: "/track", label: "Track order" }];
  const router = useRouter();
  const origin = useSearchParams().get("origin");
  const current = (href: string) => (path === "/shop" ? href === (origin === "local" ? "/shop?origin=local" : "/shop") : href === path);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const overHero = path === "/shop" && canBrowse && !scrolled; // glass over the catalogue's dark top
  const [q, setQ] = useState("");
  const [session, setSession] = useState<{ signedIn: boolean; home?: string; label?: string } | null>(null);

  useEffect(() => {
    fetch("/api/auth/session", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((d) => setSession(d))
      .catch(() => {});
  }, []);

  return (
    <header className={`s-head${overHero ? " s-head--over" : ""}`}>
      <div className="s-head__row">
        {!canBrowse && shop
          ? <Link className="s-head__shop" href={`/s/${shop.handle}`}><b>{shop.name}</b><small>on Gloma Online</small></Link>
          : <Link href="/" aria-label="Gloma Online home"><Logo /></Link>}
        <nav className={`s-head__nav${canBrowse ? "" : " s-head__nav--customer"}`} aria-label="Store">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} aria-current={current(n.href) ? "page" : undefined}>{n.label}</Link>
          ))}
        </nav>
        {home && path !== "/shop" && !tracking && <form
          className="s-search"
          role="search"
          onSubmit={(e) => { e.preventDefault(); router.push(q.trim() ? `${home}?q=${encodeURIComponent(q.trim())}` : home); }}
        >
          <Icon id="search" size={18} />
          <label className="sr-only" htmlFor="s-q">Search products</label>
          <input id="s-q" type="search" placeholder="Search products" value={q} onChange={(e) => setQ(e.target.value)} />
        </form>}
        {canSeeSmart && !path.startsWith("/shop") && !tracking && path !== "/checkout" && (
          // Only resellers and staff see this: "Shopper" shows the page exactly as a customer sees it, "Reseller" adds what you pay and earn to each product.
          <div className="s-mode" role="group" aria-label="View prices as">
            <button type="button" aria-pressed={!seller} onClick={() => setSeller(false)} title="See this page exactly as your customers do">Shopper</button>
            <button type="button" aria-pressed={seller} onClick={() => setSeller(true)} title="Also show what you pay and what you earn on each product">Reseller</button>
          </div>
        )}
        {session?.signedIn ? (
          <>
            <Link className={`s-head__signin s-head__hub${path.startsWith("/shop") ? " s-head__signin--hub" : ""}`} href={session.home ?? "/admin"}>{session.label ?? "Dashboard"} <ArrowRight size={16} /></Link>
            <form action={signOutAction}>
              <button className="s-head__signout" type="submit">Sign out</button>
            </form>
          </>
        ) : !shop && (
          <Link className="s-head__signin" href="/signin">Sign in</Link>
        )}
        {(!canBrowse || count > 0) && <button className="s-iconbtn" type="button" onClick={() => setDrawer(true)} aria-label={`Open cart, ${count} item${count === 1 ? "" : "s"}`}>
          <Icon id="bag" size={20} />
          {ready && count > 0 && <span className="s-badge" aria-hidden="true" key={count}>{count}</span>}
        </button>}
      </div>
    </header>
  );
}
