"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import LangSwitch from "@/i18n/LangSwitch";
import Logo from "@/components/ui/Logo";
import { ArrowRight, Close, Icon, Menu } from "@/components/ui/Icons";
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
  // On tracking pages the way back is to the shop this browser came from, named as a link only (not as this page's shop).
  const back = tracking && !canBrowse && lastShop ? { href: `/s/${lastShop.handle}`, label: `Back to ${lastShop.name}` } : null;
  const nav = canBrowse ? NAV : [...(back ? [back] : shop ? [{ href: `/s/${shop.handle}`, label: "All products" }] : [tracking ? { href: "/", label: "Home" } : { href: "/create-shop", label: "Sell with us" }]), { href: "/track", label: "Track order" }];
  const router = useRouter();
  // Pages below a shop's front page (product, checkout, terms, an order…) get a round back icon, unless the nav already has a way back.
  const front = path === "/shop" || /^\/s\/[^/]+$/.test(path);
  const showBack = !front && !back;
  const goBack = () => {
    const fromHere = document.referrer && new URL(document.referrer).origin === location.origin;
    if (fromHere && history.length > 1) router.back();
    else router.push(home ?? "/");
  };
  const origin = useSearchParams().get("origin");
  const current = (href: string) => (path === "/shop" ? href === (origin === "local" ? "/shop?origin=local" : "/shop") : href === path);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  // Customers on a phone: the links sit under a menu button (shown by CSS only on small screens).
  const [menu, setMenu] = useState(false);
  useEffect(() => { setMenu(false); }, [path]);
  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menu]);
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
    <header className={`s-head${overHero ? " s-head--over" : ""}${menu ? " s-head--menu" : ""}${scrolled ? " s-head--down" : ""}`} onClick={(e) => { if (menu && e.target === e.currentTarget) setMenu(false); }}>
      <div className="s-head__row">
        {showBack && <button type="button" className="s-head__back" onClick={goBack} aria-label="Go back"><Icon id="arrowLeft" size={19} /></button>}
        {!canBrowse && shop
          ? <Link className="s-head__shop" href={`/s/${shop.handle}`} data-logo={shop.logo ? true : undefined}>{shop.logo && <img className="sfa-logo" src={shop.logo} alt="" width={48} height={48} />}<b>{shop.name}</b><small>on Gloma Online</small></Link>
          : <Link href="/" aria-label="Gloma Online home"><Logo /></Link>}
        <nav className={`s-head__nav${canBrowse ? "" : " s-head__nav--customer"}${back ? " s-head__nav--back" : ""}`} aria-label="Store">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} aria-current={current(n.href) ? "page" : undefined}>{n === back && <Icon id="arrowLeft" size={15} />}{n.label}</Link>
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
        <LangSwitch />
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
        {!canBrowse && (
          <button className="s-head__menu" type="button" aria-expanded={menu} aria-controls="s-menu" onClick={() => setMenu((m) => !m)}>
            {menu ? <Close size={21} /> : <Menu size={21} />}<span className="sr-only">{menu ? "Close menu" : "Open menu"}</span>
          </button>
        )}
      </div>
      {!canBrowse && (
        <nav id="s-menu" className="s-head__panel" aria-label="Menu" hidden={!menu}>
          {lastShop && <Link href={`/s/${lastShop.handle}`} aria-current={path === `/s/${lastShop.handle}` ? "page" : undefined}><Icon id="store" size={20} /><span>{tracking ? `Back to ${lastShop.name}` : "All products"}{!tracking && <small>{lastShop.name}</small>}</span><ArrowRight size={17} /></Link>}
          <Link href="/track" aria-current={path === "/track" ? "page" : undefined}><Icon id="truck" size={20} /><span>Track your order<small>With your order number and phone</small></span><ArrowRight size={17} /></Link>
          {!lastShop && <Link href="/"><Icon id="home" size={20} /><span>Gloma Online home</span><ArrowRight size={17} /></Link>}
          {!lastShop && <Link href="/create-shop"><Icon id="sparkle" size={20} /><span>Sell with us<small>Open your own shop</small></span><ArrowRight size={17} /></Link>}
        </nav>
      )}
    </header>
  );
}
