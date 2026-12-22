"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icons";
import { rs } from "@/store/item";
import { useStore } from "@/store/state";

export default function CartDrawer() {
  const { cart, shop, drawer, setDrawer, setQty, remove } = useStore();
  const panel = useRef<HTMLElement>(null);
  // On phones the cart is a bottom sheet: drag the top bar down to close it.
  const [pull, setPull] = useState(0);
  const startY = useRef<number | null>(null);
  const grab = (e: React.TouchEvent) => { startY.current = e.touches[0].clientY; };
  const drag = (e: React.TouchEvent) => { if (startY.current !== null) setPull(Math.max(0, e.touches[0].clientY - startY.current)); };
  const letGo = () => { if (pull > 90) setDrawer(false); setPull(0); startY.current = null; };
  const lines = cart;
  const sub = Math.round(lines.reduce((s, l) => s + l.price * l.qty, 0) * 100) / 100;

  useEffect(() => {
    if (!drawer) return;
    const prev = document.activeElement as HTMLElement | null;
    panel.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawer(false);
      if (e.key === "Tab" && panel.current) {
        const f = panel.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])");
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; prev?.focus(); };
  }, [drawer, setDrawer]);

  const items = lines.reduce((s, l) => s + l.qty, 0);
  return (
    <>
      <div className="s-scrim" data-open={drawer} onClick={() => setDrawer(false)} aria-hidden="true" />
      <aside ref={panel} className="s-drawer cd" data-open={drawer} data-pull={pull > 0 || undefined} style={pull ? { transform: `translateY(${pull}px)` } : undefined} role="dialog" aria-modal="true" aria-labelledby="cd-h" tabIndex={-1} inert={!drawer}>
        <div className="cd-head" onTouchStart={grab} onTouchMove={drag} onTouchEnd={letGo} onTouchCancel={letGo}>
          <i className="cd-grip" aria-hidden="true" />
          <span className="cd-head__icon"><Icon id="bag" size={20} /></span>
          <div>
            <h2 id="cd-h">Your cart</h2>
            <p>{items === 0 ? "Nothing in it yet" : `${items} item${items === 1 ? "" : "s"}`}{shop && <> · {shop.name}</>}</p>
          </div>
          <button className="cd-close" type="button" onClick={() => setDrawer(false)} aria-label="Close cart"><Icon id="close" size={20} /></button>
        </div>
        <div className="cd-body">
          {lines.length === 0 ? (
            <div className="cd-empty">
              <span><Icon id="bag" size={30} /></span>
              <h3>Your cart is empty</h3>
              <p>{shop ? "Add something you like and it will wait here." : "Open the link the shop sent you to start."}</p>
              {shop && <Link className="cd-go" href={`/s/${shop.handle}`} onClick={() => setDrawer(false)}>See {shop.name} <Icon id="arrowLeft" size={16} /></Link>}
            </div>
          ) : (
            <ul className="cd-list">
              {lines.map((l) => (
                <li key={l.key} className="cd-line" style={{ ["--tint" as string]: l.tint }}>
                  <Link className="cd-line__img" href={l.href} onClick={() => setDrawer(false)} tabIndex={-1} aria-hidden="true">
                    {l.img ? <img src={l.img} alt="" width={84} height={84} /> : <span className="s-noimg" />}
                  </Link>
                  <div className="cd-line__main">
                    <Link className="cd-line__name" href={l.href} onClick={() => setDrawer(false)}>{l.name}</Link>
                    {l.option && <span className="cd-line__opt">{l.option}</span>}
                    <div className="cd-line__row">
                      <div className="co-qty cd-qty">
                        <button type="button" onClick={() => (l.qty > 1 ? setQty(l.key, l.qty - 1) : remove(l.key))} aria-label={l.qty > 1 ? `One less ${l.name}` : `Remove ${l.name}`}><Icon id={l.qty > 1 ? "minus" : "trash"} size={15} /></button>
                        <span aria-live="polite">{l.qty}</span>
                        <button type="button" onClick={() => setQty(l.key, l.qty + 1)} aria-label={`One more ${l.name}`}><Icon id="plus" size={15} /></button>
                      </div>
                      <b key={l.qty}>{rs(Math.round(l.price * l.qty * 100) / 100)}</b>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        {lines.length > 0 && (
          <div className="cd-foot">
            <div className="cd-foot__row"><span>Subtotal</span><b key={sub}>{rs(sub)}</b></div>
            <p className="cd-foot__note"><Icon id="truck" size={16} /> Delivery is added at checkout. You pay in cash when it arrives.</p>
            <Link className="cd-pay" href="/checkout" onClick={() => setDrawer(false)}>Checkout <Icon id="arrowLeft" size={18} /></Link>
            <button className="cd-more" type="button" onClick={() => setDrawer(false)}>Keep shopping</button>
          </div>
        )}
      </aside>
    </>
  );
}
