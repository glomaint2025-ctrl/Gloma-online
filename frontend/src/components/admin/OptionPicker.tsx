"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icons";

/** Common colours with a swatch; anything else can be typed. */
const COLOURS: [string, string][] = [["Black", "#111"], ["White", "#fff"], ["Grey", "#9aa0a6"], ["Silver", "#c9ccd1"], ["Red", "#d93025"], ["Maroon", "#7b1e2b"], ["Pink", "#f48fb1"], ["Orange", "#f28c28"],
  ["Yellow", "#f6c945"], ["Gold", "#d4a53a"], ["Green", "#2e9d5b"], ["Olive", "#7b8a3a"], ["Blue", "#2a6fdb"], ["Navy", "#14285a"], ["Sky blue", "#7cc4f2"], ["Purple", "#7e57c2"], ["Brown", "#7a5230"], ["Beige", "#e4d5b7"]];
const SIZES = ["XS", "S", "M", "L", "XL", "XXL", "Free size"];
export const swatch = (label: string) => {
  const first = label.split("/")[0].trim().toLowerCase();
  return COLOURS.find(([n]) => n.toLowerCase() === first)?.[1] ?? null;
};

/** Pick colours and sizes as chips; "Make options" turns them into one price row each (colour × size). */
export function OptionBuilder({ onMake }: { onMake: (labels: string[]) => void }) {
  const [cols, setCols] = useState<string[]>([]);
  const [sizes, setSizes] = useState<string[]>([]);
  const [typed, setTyped] = useState({ c: "", s: "" });
  const flip = (list: string[], set: (v: string[]) => void, v: string) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const addTyped = (k: "c" | "s") => {
    const v = typed[k].trim().replace(/\s+/g, " ").slice(0, 30);
    if (!v) return;
    if (k === "c" && !cols.some((x) => x.toLowerCase() === v.toLowerCase())) setCols([...cols, v]);
    if (k === "s" && !sizes.some((x) => x.toLowerCase() === v.toLowerCase())) setSizes([...sizes, v]);
    setTyped({ ...typed, [k]: "" });
  };
  const labels = cols.length && sizes.length ? cols.flatMap((c) => sizes.map((z) => `${c} / ${z}`)) : [...cols, ...sizes];
  const custom = (list: string[], preset: string[]) => list.filter((x) => !preset.includes(x));
  return (
    <div className="ob">
      <div className="ob__grp">
        <p className="ob__t">Colours <span className="ap-opt">(tap to choose)</span></p>
        <div className="ob__chips">
          {COLOURS.map(([n, hex]) => (
            <button key={n} type="button" className="ob__chip" aria-pressed={cols.includes(n)} onClick={() => flip(cols, setCols, n)}>
              <i style={{ background: hex }} aria-hidden="true" />{n}
            </button>
          ))}
          {custom(cols, COLOURS.map(([n]) => n)).map((n) => (
            <button key={n} type="button" className="ob__chip" aria-pressed="true" onClick={() => flip(cols, setCols, n)}><i className="ob__any" aria-hidden="true" />{n} ×</button>
          ))}
        </div>
        <div className="ob__add">
          <input aria-label="Another colour" placeholder="Another colour, e.g. Rose gold" value={typed.c} maxLength={30} onChange={(e) => setTyped({ ...typed, c: e.target.value })}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTyped("c"); } }} />
          <button type="button" className="p-btn p-btn--line p-btn--sm" onClick={() => addTyped("c")}>Add</button>
        </div>
      </div>
      <div className="ob__grp">
        <p className="ob__t">Sizes <span className="ap-opt">(optional)</span></p>
        <div className="ob__chips">
          {SIZES.map((n) => <button key={n} type="button" className="ob__chip" aria-pressed={sizes.includes(n)} onClick={() => flip(sizes, setSizes, n)}>{n}</button>)}
          {custom(sizes, SIZES).map((n) => <button key={n} type="button" className="ob__chip" aria-pressed="true" onClick={() => flip(sizes, setSizes, n)}>{n} ×</button>)}
        </div>
        <div className="ob__add">
          <input aria-label="Another size" placeholder="Another size, e.g. 42 or 500 ml" value={typed.s} maxLength={30} onChange={(e) => setTyped({ ...typed, s: e.target.value })}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTyped("s"); } }} />
          <button type="button" className="p-btn p-btn--line p-btn--sm" onClick={() => addTyped("s")}>Add</button>
        </div>
      </div>
      <div className="ob__go">
        <button type="button" className="p-btn p-btn--sm" disabled={labels.length < 1 || labels.length > 100} onClick={() => onMake(labels)}>
          Make {labels.length || ""} option{labels.length === 1 ? "" : "s"}
        </button>
        <span>{labels.length > 100 ? "Up to 100 options." : labels.length ? labels.slice(0, 4).join(", ") + (labels.length > 4 ? ` and ${labels.length - 4} more` : "") : "Choose colours, sizes or both. The prices you typed are copied to each; change any of them after."}</span>
      </div>
    </div>
  );
}

/** One option's name: tap to open a list of colours and sizes, or type anything else. */
export function OptionField({ id, value, onChange, fresh = false }: { id: string; value: string; onChange: (v: string) => void; fresh?: boolean }) {
  const [open, setOpen] = useState(fresh);
  const box = useRef<HTMLDivElement>(null);
  // A row that was just added comes into view with its list open, so it is clear that something happened.
  useEffect(() => {
    if (!fresh) return;
    box.current?.querySelector("input")?.focus({ preventScroll: true });
    box.current?.closest(".p-variant")?.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [fresh]);
  useEffect(() => {
    if (!open) return;
    const out = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", out);
    document.addEventListener("focusin", out);
    return () => { document.removeEventListener("pointerdown", out); document.removeEventListener("focusin", out); };
  }, [open]);
  const parts = value.split("/").map((x) => x.trim()).filter(Boolean);
  const same = (a: string, b?: string) => a.toLowerCase() === b?.toLowerCase();
  const colour = parts.find((x) => COLOURS.some(([n]) => same(n, x))), size = parts.find((x) => SIZES.some((n) => same(n, x)));
  const typed = parts.filter((x) => x !== colour && x !== size);
  const put = (c?: string, z?: string) => onChange([c, ...typed, z].filter(Boolean).join(" / ").slice(0, 80));
  const dot = swatch(value);
  return (
    <div className="of" ref={box} onKeyDown={(e) => { if (e.key === "Escape" && open) { e.stopPropagation(); setOpen(false); } }}>
      <span className="of__in">
        {dot && <i className="ob__dot" style={{ background: dot }} aria-hidden="true" />}
        <input id={id} value={value} placeholder="e.g. Black / Large" maxLength={80} autoComplete="off" onChange={(e) => onChange(e.target.value)} onClick={() => setOpen(true)} />
        <button type="button" aria-expanded={open} aria-label="Choose a colour and size" onClick={() => setOpen(!open)}><Icon id="chevron" size={16} /></button>
      </span>
      {open && (
        <div className="of__pop" role="group" aria-label="Choose a colour and size">
          <p className="ob__t">Colours</p>
          <div className="ob__chips">{COLOURS.map(([n, hex]) => (
            <button key={n} type="button" className="ob__chip" aria-pressed={same(n, colour)} onClick={() => put(same(n, colour) ? undefined : n, size)}><i style={{ background: hex }} aria-hidden="true" />{n}</button>
          ))}</div>
          <p className="ob__t">Sizes</p>
          <div className="ob__chips">{SIZES.map((n) => (
            <button key={n} type="button" className="ob__chip" aria-pressed={same(n, size)} onClick={() => put(colour, same(n, size) ? undefined : n)}>{n}</button>
          ))}</div>
          <div className="of__end"><span>Something else? Type it in the box.</span><button type="button" className="p-btn p-btn--sm" onClick={() => setOpen(false)}>Done</button></div>
        </div>
      )}
    </div>
  );
}
