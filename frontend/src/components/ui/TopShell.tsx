"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import LangSwitch from "@/i18n/LangSwitch";
import Logo from "@/components/ui/Logo";
import { Icon } from "@/components/ui/Icons";
import { signOutAction } from "@/server/auth/actions";

export type TopNavItem = { href: string; label: string; icon: string; count?: number; countLabel?: string; group?: string };

const GROUP_ICON: Record<string, string> = { Catalogue: "box", People: "user", Orders: "receipt", More: "grid" };

/**
 * The reseller hub and supplier portal: a floating bar across the top, like the home page, instead of a side menu.
 * Wide screens show every section in the bar; smaller ones put them under a menu button.
 */
export default function TopShell({ area, place, user, nav, root, banner, help, photos, cta, children }: {
  area: string; place: { name: string; sub?: string }; user: { name: string; email: string; logo?: string | null };
  nav: TopNavItem[]; root: string; banner?: React.ReactNode; children: React.ReactNode;
  /** "Get help" page, shown in the account menu (not in the bar). */
  help?: string;
  /** Small screens: the pages shown as photos at the top of the menu (link and picture); the first one is the largest. */
  photos?: { href: string; img: string }[];
  /** Small screens: the one big button at the end of the photo menu. */
  cta?: { href: string; label: string };
}) {
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  const [acct, setAcct] = useState(false);
  const [drop, setDrop] = useState<string | null>(null);
  const dropRef = useRef<HTMLElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const acctRef = useRef<HTMLDivElement>(null);
  const isCur = (href: string) => (href === root ? path === href : path.startsWith(href));
  const attention = nav.reduce((n, x) => n + (x.count ?? 0), 0);
  // Items in the order given; grouped ones gather where their group first appears.
  type Part = { kind: "item"; n: TopNavItem } | { kind: "group"; name: string; items: TopNavItem[] };
  const parts = nav.reduce<Part[]>((out, n) => {
    if (!n.group) return [...out, { kind: "item", n }];
    const g = out.find((p): p is Extract<Part, { kind: "group" }> => p.kind === "group" && p.name === n.group);
    if (g) g.items.push(n); else out.push({ kind: "group", name: n.group, items: [n] });
    return out;
  }, []);

  useEffect(() => { setMenu(false); setAcct(false); setDrop(null); }, [path]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on(); window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => {
    if (!menu && !acct && !drop) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setMenu(false); setAcct(false); setDrop(null); } };
    const click = (e: MouseEvent) => {
      if (acct && acctRef.current && !acctRef.current.contains(e.target as Node)) setAcct(false);
      if (drop && dropRef.current && !dropRef.current.contains(e.target as Node)) setDrop(null);
    };
    document.addEventListener("keydown", key); document.addEventListener("mousedown", click);
    if (menu) document.documentElement.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("mousedown", click); document.documentElement.style.overflow = ""; };
  }, [menu, acct, drop]);
  const shut = () => setMenu(false);
  const tiles = (photos ?? []).flatMap((p) => { const n = nav.find((x) => x.href === p.href); return n ? [{ ...n, img: p.img }] : []; });
  const others = nav.filter((n) => !tiles.some((t) => t.href === n.href));
  const count = (n: TopNavItem) => (n.count ? <span className="tn__count" aria-label={n.countLabel}>{n.count}</span> : null);
  const initial = (user.name || user.email || "?").trim().slice(0, 1).toUpperCase();

  return (
    <div className="tn-shell">
      <header className={`tn${scrolled ? " tn--up" : ""}${menu ? " tn--open" : ""}`} onClick={(e) => { if (menu && e.target === e.currentTarget) setMenu(false); }}>
        <div className="tn__bar">
          <Link href="/" className="tn__logo" aria-label="Gloma Online home"><Logo /></Link>
          <Link href={root} className="tn__place" title={area}><b>{place.name}</b>{place.sub && <small>{place.sub}</small>}</Link>
          <nav className="tn__links" aria-label={area} ref={dropRef}>
            {parts.map((part) => part.kind === "item" ? (
              <Link key={part.n.href} href={part.n.href} aria-current={isCur(part.n.href) ? "page" : undefined}>
                <Icon id={part.n.icon} size={17} />{part.n.label}
                {part.n.count ? <span className="tn__count" aria-label={part.n.countLabel ?? `${part.n.count} need you`}>{part.n.count}</span> : null}
              </Link>
            ) : (
              <div key={part.name} className="tn__grp">
                <button type="button" className="tn__grpbtn" aria-expanded={drop === part.name} aria-haspopup="true" data-cur={part.items.some((n) => isCur(n.href)) || undefined}
                  onClick={() => setDrop((d) => (d === part.name ? null : part.name))}>
                  <Icon id={GROUP_ICON[part.name] ?? "grid"} size={17} />{part.name}
                  {part.items.some((n) => n.count) ? <span className="tn__count">{part.items.reduce((t, n) => t + (n.count ?? 0), 0)}</span> : null}
                  <Icon id="chevron" size={14} />
                </button>
                {drop === part.name && (
                  <div className="tn__drop">
                    {part.items.map((n) => (
                      <Link key={n.href} href={n.href} aria-current={isCur(n.href) ? "page" : undefined}>
                        <span className="tn__pi"><Icon id={n.icon} size={17} /></span>{n.label}
                        {n.count ? <span className="tn__count">{n.count}</span> : null}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </nav>
          <LangSwitch className="tn__lang" />
          <div className="tn__acct" ref={acctRef}>
            <button type="button" className="tn__me" aria-expanded={acct} aria-haspopup="menu" onClick={() => setAcct((a) => !a)} aria-label={`Account: ${user.name}`}>
              <span data-logo={user.logo ? true : undefined}>{user.logo ? <img src={user.logo} alt="" width={36} height={36} /> : initial}</span><Icon id="chevron" size={15} />
            </button>
            {acct && (
              <div className="tn__pop" role="menu">
                <div className="tn__who"><span data-logo={user.logo ? true : undefined}>{user.logo ? <img src={user.logo} alt="" width={36} height={36} /> : initial}</span><div><b>{user.name}</b><small>{user.email}</small></div></div>
                <p className="tn__area">{area}{place.sub ? ` · ${place.sub}` : ""}</p>
                {help && <Link href={help} role="menuitem" aria-current={path === help ? "page" : undefined} onClick={() => setAcct(false)}><Icon id="help" size={17} /> Help and support</Link>}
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
        <div id="tn-menu" className={`tn__panel${photos ? " tn__panel--ph" : ""}`} hidden={!menu}>
          {photos ? (
            <nav className="tn-ph" aria-label={area}>
              <div className="tn-ph__pics">
                {tiles.map((n) => <Link key={n.href} href={n.href} onClick={shut} aria-current={isCur(n.href) ? "page" : undefined}><img src={n.img} alt="" loading="lazy" /><b>{n.label}</b>{count(n)}</Link>)}
              </div>
              <div className="tn-ph__list">
                {others.map((n) => <Link key={n.href} href={n.href} onClick={shut} aria-current={isCur(n.href) ? "page" : undefined}><span>{n.label}</span>{count(n)}</Link>)}
              </div>
              {cta && <Link className="tn-ph__cta" href={cta.href} onClick={shut}><Icon id="plus" size={20} /> <span>{cta.label}</span></Link>}
            </nav>
          ) : <nav aria-label={area}>
            {parts.map((part) => {
              const link = (n: TopNavItem) => (
                <Link key={n.href} href={n.href} aria-current={isCur(n.href) ? "page" : undefined}>
                  <span className="tn__pi"><Icon id={n.icon} size={19} /></span>{n.label}
                  {n.count ? <span className="tn__count">{n.count}</span> : <Icon id="arrowLeft" size={16} />}
                </Link>
              );
              return part.kind === "item" ? link(part.n) : <div key={part.name} className="tn__pgrp"><p>{part.name}</p>{part.items.map(link)}</div>;
            })}
          </nav>}
          <div className="tn__panelfoot">
            <div className="tn__who"><span data-logo={user.logo ? true : undefined}>{user.logo ? <img src={user.logo} alt="" width={36} height={36} /> : initial}</span><div><b>{user.name}</b><small>{user.email}</small></div></div>
            {help && <Link className="tn__help" href={help} onClick={() => setMenu(false)}><Icon id="help" size={17} /> Help</Link>}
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
