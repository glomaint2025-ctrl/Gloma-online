"use client";

import { useState } from "react";
import { Icon } from "./Icons";

export type Suggestion = { id: string; label: string; sub?: string; pick: () => void };

/**
 * A normal text box that also suggests as you type. Nothing has to be chosen: what is typed is what is sent.
 * Arrow keys and Enter choose; Escape closes. `items` are the suggestions for the present text.
 */
export default function SuggestInput({ items, value, onValue, icon = "search", ...props }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & {
  id: string; items: Suggestion[]; value: string; onValue: (v: string) => void; icon?: string;
}) {
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(-1);
  const show = open && items.length > 0;
  const at = Math.min(hi, items.length - 1);
  const pick = (s: Suggestion) => { s.pick(); setOpen(false); setHi(-1); };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" && items.length) { e.preventDefault(); setOpen(true); setHi(Math.min(at + 1, items.length - 1)); }
    else if (e.key === "ArrowUp" && show) { e.preventDefault(); setHi(Math.max(at - 1, -1)); }
    else if (e.key === "Enter" && show && at >= 0) { e.preventDefault(); pick(items[at]); }
    else if (e.key === "Escape") { setOpen(false); setHi(-1); }
  };
  return (
    <div className="sg">
      <input {...props} value={value} autoComplete="off" role="combobox" aria-autocomplete="list" aria-expanded={show} aria-controls={`${props.id}-sg`} aria-activedescendant={show && at >= 0 ? `${props.id}-sg-${at}` : undefined}
        onChange={(e) => { onValue(e.target.value); setOpen(true); setHi(-1); }} onFocus={() => setOpen(true)} onBlur={() => { setOpen(false); setHi(-1); }} onKeyDown={key} />
      {show && (
        <ul className="sg__list" role="listbox" id={`${props.id}-sg`}>
          {items.map((s, i) => (
            // mousedown is stopped so the box keeps the focus until the click has chosen.
            <li key={s.id} id={`${props.id}-sg-${i}`} role="option" aria-selected={i === at} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(s)}>
              <Icon id={icon} size={17} /><span><b translate="no">{s.label}</b>{s.sub && <small>{s.sub}</small>}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
