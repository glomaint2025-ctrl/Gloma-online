"use client";

import Link from "next/link";
import { useRef, useState } from "react";

type Choice = { id: string; name: string };

/**
 * The supplier box: type part of a name and pick from the matches, or open the whole list.
 * The form sends the chosen id. Text that matches nobody sends nothing, so a product can't land on the wrong supplier.
 */
export default function SupplierPicker({ choices, value, onChange }: { choices: Choice[]; value: string; onChange: (id: string) => void }) {
  const nameOf = (id: string) => choices.find((c) => c.id === id)?.name ?? "";
  const [text, setText] = useState(nameOf(value));
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState(false); // until something is typed, the open list shows everyone
  const [at, setAt] = useState(0);
  const list = useRef<HTMLUListElement>(null);

  const q = text.trim().toLowerCase();
  const found = typed && q ? choices.filter((c) => c.name.toLowerCase().includes(q)) : choices;

  const show = () => { if (!open) { setOpen(true); setTyped(false); setAt(Math.max(0, choices.findIndex((c) => c.id === value))); } };
  const pick = (c: Choice) => { onChange(c.id); setText(c.name); setOpen(false); setTyped(false); };
  const go = (i: number) => { setAt(i); list.current?.children[i]?.scrollIntoView({ block: "nearest" }); };
  const type = (t: string) => {
    setText(t); setTyped(true); setOpen(true); setAt(0);
    const same = choices.filter((c) => c.name.toLowerCase() === t.trim().toLowerCase());
    onChange(same.length === 1 ? same[0].id : "");
  };
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return show();
      if (found.length) go((at + (e.key === "ArrowDown" ? 1 : -1) + found.length) % found.length);
    } else if (e.key === "Enter" && open) { // never submits the form while the list is open
      e.preventDefault();
      if (found[at]) pick(found[at]);
    } else if (e.key === "Escape" && open) { e.preventDefault(); setOpen(false); }
  };

  return (
    <div className="sp">
      <input type="hidden" name="supplier" value={value} />
      <input id="ap-supplier" type="text" role="combobox" autoComplete="off" spellCheck={false} placeholder="Type a supplier's name"
        aria-expanded={open} aria-controls="ap-supplier-list" aria-autocomplete="list" aria-activedescendant={open && found[at] ? `ap-sup-${found[at].id}` : undefined}
        value={text} onChange={(e) => type(e.target.value)} onKeyDown={keys} onClick={show}
        onFocus={(e) => { e.target.select(); show(); }} onBlur={() => setOpen(false)} />
      <span className="sp__chev" aria-hidden="true" />
      {/* Pressing in the list must not take focus from the box, or the list would close before the click lands. */}
      <ul id="ap-supplier-list" ref={list} role="listbox" aria-label="Suppliers" hidden={!open || !found.length} onMouseDown={(e) => e.preventDefault()}>
        {found.map((c, i) => (
          <li key={c.id} id={`ap-sup-${c.id}`} role="option" aria-selected={c.id === value} data-at={i === at} onMouseMove={() => i !== at && setAt(i)} onClick={() => pick(c)}>{c.name}</li>
        ))}
      </ul>
      {!value && (
        <p className="sp__none" role="status">
          {found.length === 0 ? <>No approved supplier matches “{text.trim()}”. <Link href="/admin/suppliers">See all suppliers</Link></> : "Pick a supplier from the list."}
        </p>
      )}
    </div>
  );
}
