"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "./Icons";

export type SearchOption = { value: string; label: string; sub?: string; disabled?: boolean };

/**
 * A drop-in for a long <select>: type to filter, arrows and Enter to choose.
 * The chosen value is sent in a hidden input called `name`, so server actions read it like a select.
 */
export default function SearchSelect({ id, name, options, value, defaultValue = "", onChange, placeholder = "Choose…", emptyLabel, invalid }: {
  id?: string; name?: string; options: SearchOption[]; value?: string; defaultValue?: string; onChange?: (v: string) => void;
  placeholder?: string; emptyLabel?: string; invalid?: boolean;
}) {
  const auto = useId();
  const uid = id ?? auto;
  const [own, setOwn] = useState(defaultValue);
  const val = value ?? own;
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hi, setHi] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const all = emptyLabel !== undefined ? [{ value: "", label: emptyLabel }, ...options] : options;
  const cur = all.find((o) => o.value === val && (o.value !== "" || emptyLabel !== undefined));

  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", off);
    return () => document.removeEventListener("mousedown", off);
  }, [open]);

  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = all.filter((o) => words.every((w) => `${o.label} ${o.sub ?? ""}`.toLowerCase().includes(w)));
  const usable = list.filter((o) => !o.disabled);
  const active = open ? usable[Math.min(hi, usable.length - 1)] : undefined;
  const pick = (o: SearchOption) => { if (value === undefined) setOwn(o.value); onChange?.(o.value); setOpen(false); setQ(""); };
  const start = () => { if (!open) { setOpen(true); setQ(""); setHi(Math.max(0, usable.findIndex((o) => o.value === val))); } };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); if (!open) start(); else setHi((h) => Math.min(h + 1, usable.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
    else if (e.key === "Enter") { if (open) { e.preventDefault(); if (active) pick(active); } }
    else if (e.key === "Escape") { setOpen(false); setQ(""); }
    else if (e.key === "Tab") setOpen(false);
  };

  return (
    <div className="srch" ref={box} data-open={open || undefined} data-invalid={invalid || undefined}>
      {name && <input type="hidden" name={name} value={val} />}
      <div className="srch__box" onMouseDown={(e) => { if (e.target !== input.current) { e.preventDefault(); input.current?.focus(); start(); } }}>
        <Icon id="search" size={16} />
        <input ref={input} id={uid} role="combobox" aria-expanded={open} aria-controls={`${uid}-list`} aria-autocomplete="list" aria-invalid={invalid || undefined}
          aria-activedescendant={active ? `${uid}-o-${active.value || "none"}` : undefined} autoComplete="off" spellCheck={false}
          value={open ? q : cur?.label ?? ""} placeholder={open && cur ? cur.label : placeholder}
          onFocus={start} onClick={start} onChange={(e) => { setQ(e.target.value); setHi(0); setOpen(true); }} onKeyDown={key} />
        <span className="srch__chev" aria-hidden="true"><Icon id="chevron" size={15} /></span>
      </div>
      {open && (
        <ul className="srch__list" role="listbox" id={`${uid}-list`}>
          {list.length === 0 && <li className="srch__none">Nothing matches “{q}”.</li>}
          {list.map((o) => (
            <li key={o.value || "none"} id={`${uid}-o-${o.value || "none"}`} role="option" aria-selected={o.value === val} aria-disabled={o.disabled || undefined}
              data-hi={active?.value === o.value || undefined} onMouseDown={(e) => e.preventDefault()} onClick={() => { if (!o.disabled) pick(o); }}>
              <span><b>{o.label}</b>{o.sub && <small>{o.sub}</small>}</span>
              {o.value === val && <Icon id="check" size={15} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
