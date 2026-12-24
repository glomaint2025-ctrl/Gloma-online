"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DictContext } from "@/i18n/context";
import { tr } from "@/i18n/translate";

export type Ask = { text: string; yes?: string; tone?: "bad" };

/**
 * The site's own "are you sure?" window, instead of the browser's. `text` is a question, then what happens if they agree:
 * "Approve this shop? The reseller can sell straight away." The question becomes the heading.
 * `ask` answers true only when the yes button is pressed; Escape, the other button and a click outside mean no.
 */
export function useConfirm() {
  const [open, setOpen] = useState<(Ask & { answer: (yes: boolean) => void }) | null>(null);
  const ask = useCallback((a: Ask) => new Promise<boolean>((answer) => setOpen({ ...a, answer })), []);
  const close = (yes: boolean) => { open?.answer(yes); setOpen(null); };
  return { ask, dialog: open && createPortal(<Dialog {...open} onAnswer={close} />, document.body) };
}

function Dialog({ text, yes = "Yes", tone, onAnswer }: Ask & { onAnswer: (yes: boolean) => void }) {
  const dict = use(DictContext);
  const ref = useRef<HTMLDialogElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => { ref.current?.showModal(); first.current?.focus(); }, []);
  const [, title, more] = /^([\s\S]*?\?)\s+([\s\S]+)$/.exec(tr(dict, text)) ?? [null, tr(dict, text), ""];
  const bad = tone === "bad";
  return (
    <dialog ref={ref} className="cf" data-tone={tone} role="alertdialog" aria-labelledby="cf-t" aria-describedby={more ? "cf-m" : undefined}
      onCancel={(e) => { e.preventDefault(); onAnswer(false); }} onClick={(e) => { if (e.target === ref.current) onAnswer(false); }}>
      <div className="cf__in">
        <span className="cf__ic" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="42" height="42" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path pathLength={1} d={bad ? "M12 6v7.5M12 17.6v.1" : "M5 12.5l4.5 4.5L19 7.5"} />
          </svg>
        </span>
        <h2 id="cf-t" translate="no">{title}</h2>
        {more && <p id="cf-m" translate="no">{more}</p>}
        <div className="cf__acts">
          {/* For something that is hard to undo, Enter must not do it by accident. */}
          <button type="button" ref={bad ? first : undefined} onClick={() => onAnswer(false)}>{bad ? "Go back" : "Not yet"}</button>
          <button type="button" ref={bad ? undefined : first} className="cf__yes" onClick={() => onAnswer(true)}>{yes}</button>
        </div>
      </div>
    </dialog>
  );
}
