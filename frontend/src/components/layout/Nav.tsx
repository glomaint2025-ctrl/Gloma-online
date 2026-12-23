"use client";

import { useEffect, useRef, useState } from "react";
import { site } from "@/config/site";
import LangSwitch from "@/i18n/LangSwitch";
import Logo from "@/components/ui/Logo";
import { ArrowRight, Close, Menu } from "@/components/ui/Icons";

export default function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("");
  const [session, setSession] = useState<{ signedIn: boolean; name?: string; home?: string; label?: string } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    fetch("/api/auth/session", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((d) => setSession(d))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
      if (window.scrollY <= 24) setActive(""); // back on the hero: no section is current
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    const ids = site.nav.map((n) => n.href.slice(1));
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: "-45% 0px -50% 0px" },
    );
    ids.forEach((id) => { const el = document.getElementById(id); if (el) io.observe(el); });
    return () => { window.removeEventListener("scroll", onScroll); io.disconnect(); };
  }, []);

  // mobile menu: lock scroll, trap focus, close on Escape
  useEffect(() => {
    if (!open) return;
    document.documentElement.style.overflow = "hidden";
    const panel = panelRef.current!;
    const focusables = () => Array.from(panel.querySelectorAll<HTMLElement>("a,button"));
    focusables()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); toggleRef.current?.focus(); }
      if (e.key === "Tab") {
        const f = focusables(); const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    const wide = window.matchMedia("(min-width: 1241px)"); // the links fit in the bar again
    const onWide = () => setOpen(false);
    wide.addEventListener("change", onWide);
    return () => { document.documentElement.style.overflow = ""; wide.removeEventListener("change", onWide); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <header className={`nav${scrolled ? " nav--scrolled" : ""}${open ? " nav--open" : ""}`} onClick={(e) => { if (open && e.target === e.currentTarget) setOpen(false); }}>
      <div className="nav__bar">
        <a href="#top" className="nav__logo">
          <Logo />
        </a>
        <nav aria-label="Main" className="nav__links">
          {site.nav.map((n) => (
            <a key={n.href} href={n.href} aria-current={active === n.href.slice(1) ? "true" : undefined}>{n.label}</a>
          ))}
        </nav>
        <div className="nav__actions">
          {session?.signedIn ? (
            <a className="nav__cta" href={session.home ?? "/admin"}>{session.label ?? "Dashboard"} <ArrowRight size={17} /></a>
          ) : (
            <>
              <a className="nav__link" href={site.links.signIn}>Sign in</a>
              <a className="nav__link" href={site.links.supplierSignup}>Become a supplier</a>
              <a className="nav__cta" href={site.links.createShop}>Create your own shop <ArrowRight size={17} /></a>
            </>
          )}
        </div>
        <LangSwitch className="nav__lang" />
        <button ref={toggleRef} className="nav__toggle" aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen((o) => !o)}>
          {open ? <Close size={22} /> : <Menu size={22} />}
          <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
        </button>
      </div>

      <div id="mobile-menu" ref={panelRef} className="nav__panel" data-open={open} hidden={!open}>
        <nav aria-label="Mobile">
          {site.nav.map((n) => (
            <a key={n.href} href={n.href} aria-current={active === n.href.slice(1) ? "true" : undefined} onClick={() => setOpen(false)}>{n.label}<ArrowRight size={18} /></a>
          ))}
        </nav>
        <div className="nav__panel-ctas">
          {session?.signedIn ? (
            <a className="nav__cta" href={session.home ?? "/admin"}>{session.label ?? "Dashboard"} <ArrowRight size={17} /></a>
          ) : (
            <>
              <a className="nav__cta" href={site.links.createShop}>Create your own shop <ArrowRight size={17} /></a>
              <a className="btn btn--outline" href={site.links.supplierSignup}>Become a supplier</a>
              <a className="btn btn--outline" href={site.links.signIn}>Sign in</a>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
