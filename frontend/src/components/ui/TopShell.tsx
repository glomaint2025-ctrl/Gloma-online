"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Logo from "@/components/ui/Logo";
import { Icon } from "@/components/ui/Icons";
import { signOutAction } from "@/server/auth/actions";

export type TopNavItem = { href: string; label: string; icon: string; count?: number; countLabel?: string };

/**
 * The reseller hub and supplier portal: a floating bar across the top, like the home page, instead of a side menu.
 * Wide screens show every section in the bar; smaller ones put them under a menu button.
 */
export default function TopShell({ area, place, user, nav, root, banner, children }: {
  area: string; place: { name: string; sub?: string }; user: { name: string; email: string };
  nav: TopNavItem[]; root: string; banner?: React.ReactNode; children: React.ReactNode;
}) {
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  const [acct, setAcct] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const acctRef = useRef<HTMLDivElement>(null);
  const isCur = (href: string) => (href === root ? path === href : path.startsWith(href));
  const attention = nav.reduce((n, x) => n + (x.count ?? 0), 0);

  useEffect(() => { setMenu(false); setAcct(false); }, [path]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on(); window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => {
    if (!menu && !acct) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setMenu(false); setAcct(false); } };
    const click = (e: MouseEvent) => { if (acct && acctRef.current && !acctRef.current.contains(e.target as Node)) setAcct(false); };
    document.addEventListener("keydown", key); document.addEventListener("mousedown", click);
    if (menu) document.documentElement.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("mousedown", click); document.documentElement.style.overflow = ""; };
  }, [menu, acct]);
  const initial = (user.name || user.email || "?").trim().slice(0, 1).toUpperCase();

  return (
    <div className="tn-shell">
      <header className={`tn${scrolled ? " tn--up" : ""}${menu ? " tn--open" : ""}`} onClick={(e) => { if (menu && e.target === e.currentTarget) setMenu(false); }}>
        <div className="tn__bar">
          <Link href="/" className="tn__logo" aria-label="Gloma Online home"><Logo /></Link>
          <Link href={root} className="tn__place" title={area}><b>{place.name}</b>{place.sub && <small>{place.sub}</small>}</Link>
          <nav className="tn__links" aria-label={area}>
            {nav.map((n) => (
              <Link key={n.href} href={n.href} aria-current={isCur(n.href) ? "page" : undefined}>
                <Icon id={n.icon} size={17} />{n.label}
                {n.count ? <span className="tn__count" aria-label={n.countLabel ?? `${n.count} need you`}>{n.count}</span> : null}
              </Link>
            ))}
          </nav>
          <div className="tn__acct" ref={acctRef}>
            <button type="button" className="tn__me" aria-expanded={acct} aria-haspopup="menu" onClick={() => setAcct((a) => !a)} aria-label={`Account: ${user.name}`}>
              <span>{initial}</span><Icon id="chevron" size={15} />
            </button>
            {acct && (
              <div className="tn__pop" role="menu">
                <div className="tn__who"><span>{initial}</span><div><b>{user.name}</b><small>{user.email}</small></div></div>
                <p className="tn__area">{area}{place.sub ? ` · ${place.sub}` : ""}</p>
                <Link href="/" role="menuitem"><Icon id="home" size={17} /> Gloma Online home</Link>
                <form action={signOutAction}><button type="submit" role="menuitem"><Icon id="logout" size={17} /> Sign out</button></form>
              </div>
            )}
          </div>
          <button type="button" className="tn__toggle" aria-expanded={menu} aria-controls="tn-menu" onClick={() => setMenu((m) => !m)}>
            {menu ? <Icon id="close" size={21} /> : <span className="tn__burger" aria-hidden="true"><i /><i /><i /></span>}
            <span className="sr-only">{menu ? "Close menu" : "Open menu"}</span>
            {!menu && attention > 0 && <span className="tn__dot" aria-hidden="true" />}
          </button>
        </div>
        <div id="tn-menu" className="tn__panel" hidden={!menu}>
          <nav aria-label={area}>
            {nav.map((n) => (
              <Link key={n.href} href={n.href} aria-current={isCur(n.href) ? "page" : undefined}>
                <span className="tn__pi"><Icon id={n.icon} size={19} /></span>{n.label}
                {n.count ? <span className="tn__count">{n.count}</span> : <Icon id="arrowLeft" size={16} />}
              </Link>
            ))}
          </nav>
          <div className="tn__panelfoot">
            <div className="tn__who"><span>{initial}</span><div><b>{user.name}</b><small>{user.email}</small></div></div>
            <form action={signOutAction}><button type="submit"><Icon id="logout" size={17} /> Sign out</button></form>
          </div>
        </div>
      </header>
      <main id="main" className="d-main tn-main">
        {banner}
        {children}
      </main>
    </div>
  );
}
