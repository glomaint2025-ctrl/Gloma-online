"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/ui/Icons";

/**
 * A "Review" button that opens a side panel over the list, so staff can read an application
 * and decide without leaving the page. The panel's content is rendered on the server and passed in.
 */
export default function QuickReview({ title, sub, label = "Review", primary = false, children }: {
  title: string; sub?: React.ReactNode; label?: string; primary?: boolean; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    const trigger = btn.current;
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; trigger?.focus(); };
  }, [open]);

  return (
    <>
      <button ref={btn} type="button" className={`p-btn p-btn--sm${primary ? "" : " p-btn--line"} qr-open`} onClick={() => setOpen(true)} aria-haspopup="dialog">
        <Icon id="search" size={15} /> {label}
      </button>
      {open && createPortal(
        <div className="qr" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="qr__panel" role="dialog" aria-modal="true" aria-labelledby="qr-title" tabIndex={-1} ref={panel}>
            <header className="qr__head">
              <div><h2 id="qr-title">{title}</h2>{sub && <div className="qr__sub">{sub}</div>}</div>
              <button type="button" className="qr__x" onClick={() => setOpen(false)} aria-label="Close"><Icon id="close" size={20} /></button>
            </header>
            <div className="qr__body">{children}</div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
