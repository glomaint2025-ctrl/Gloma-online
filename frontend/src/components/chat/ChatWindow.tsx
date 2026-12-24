"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import ChatThread from "./ChatThread";
import { Icon } from "@/components/ui/Icons";

export type ChatProduct = { id: string; name: string; photo: string | null; href?: string | null };

/** The reseller's chat: a window in the corner on a computer, a sheet from the bottom on a phone. */
export default function ChatWindow({ product, onClose }: { product: ChatProduct; onClose: () => void }) {
  const win = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    win.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("keydown", key); from?.focus?.(); };
  }, [onClose]);
  // Drawn on <body>: the page's own animations would otherwise keep it from sticking to the screen.
  return createPortal(
    <div className="cw" ref={win} role="dialog" aria-label="Ask Gloma Online" tabIndex={-1}>
      <header>
        {product.photo ? <img src={product.photo} alt="" width={50} height={50} /> : <span className="cw__none"><Icon id="box" size={22} /></span>}
        <div><b>Ask Gloma Online</b>{product.href ? <Link href={product.href} translate="no">{product.name}</Link> : <small translate="no">{product.name}</small>}</div>
        <button type="button" onClick={onClose} aria-label="Close"><Icon id="close" size={20} /></button>
      </header>
      <ChatThread key={product.id} to={{ product: product.id }} />
    </div>, document.body);
}
