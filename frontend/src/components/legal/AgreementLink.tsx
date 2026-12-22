"use client";

import { useRef } from "react";
import { LEGAL, type LegalSlug } from "@/content/legal";
import { Icon } from "@/components/ui/Icons";
import LegalBody from "./LegalBody";

/**
 * A link-styled button that opens a document in a pop-up, so the sign-up form keeps what was typed.
 * "I agree" closes it and calls onAgree (which ticks the sign-up's agreement box).
 */
export default function AgreementLink({ slug, onAgree, children }: { slug: LegalSlug; onAgree?: () => void; children?: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const doc = LEGAL[slug];
  const close = () => ref.current?.close();
  return (
    <>
      <button type="button" className="ag-link" onClick={() => ref.current?.showModal()}>{children ?? doc.title}</button>
      <dialog ref={ref} className="ag-dialog" aria-labelledby={`ag-${slug}`} onClick={(e) => { if (e.target === ref.current) close(); }}>
        <div className="ag-box">
          <header>
            <div><h2 id={`ag-${slug}`}>{doc.title}</h2><small>Updated {doc.updated} · Draft</small></div>
            <button type="button" className="ag-x" onClick={close} aria-label="Close"><Icon id="close" size={18} /></button>
          </header>
          <div className="ag-scroll"><LegalBody doc={doc} idPrefix={`ag-${slug}-`} /></div>
          <footer>
            <a href={`/${slug}`} target="_blank" rel="noopener">Open full page</a>
            {onAgree ? (
              <button type="button" className="s-btn s-btn--ink" onClick={() => { onAgree(); close(); }}><Icon id="check" size={16} /> I agree</button>
            ) : <button type="button" className="s-btn s-btn--line" onClick={close}>Close</button>}
          </footer>
        </div>
      </dialog>
    </>
  );
}
