"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/ui/Icons";
import { quickAddCategoryAction, staffAddProductAction } from "@/server/catalog/actions";
import { ActionForm, FieldError } from "./ActionForm";
import { lkr } from "./money";
import SupplierPicker from "./SupplierPicker";
import SearchSelect from "@/components/ui/SearchSelect";

type Row = { key: number; sku: string; optionLabel: string; cost: string; company: string; retail: string; original: string; weightGrams: string; stock: string };
type Category = { id: string; name: string; parentName: string | null; top?: boolean };
const MAX_PHOTOS = 10;
const MAX_UPLOAD = 55 * 1024 * 1024; // the server takes 60 MB per request
const row = (key: number): Row => ({ key, sku: "", optionLabel: "", cost: "", company: "", retail: "", original: "", weightGrams: "", stock: "" });
const opt = <span className="ap-opt">(optional)</span>;

/** What was typed, in cents; null when empty or not a price. The server checks every price again. */
const cents = (s: string) => {
  const t = s.replace(/[,\s]/g, "");
  return /^\d+(\.\d{1,2})?$/.test(t) ? Math.round(Number(t) * 100) : null;
};

/** Photos chosen so far, with previews. Choosing again adds to them; the first one is the cover. */
function Photos() {
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<{ file: File; url: string }[]>([]);
  const [note, setNote] = useState("");
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);
  const put = (next: { file: File; url: string }[]) => {
    const dt = new DataTransfer();
    next.forEach((f) => dt.items.add(f.file));
    if (input.current) input.current.files = dt.files;
    setFiles(next);
  };
  const add = (list: FileList | null) => {
    const seen = new Set(files.map((f) => `${f.file.name}:${f.file.size}`));
    const picked = [...(list ?? [])].filter((f) => f.type.startsWith("image/") && !seen.has(`${f.name}:${f.size}`));
    const next = [...files];
    let left = MAX_UPLOAD - files.reduce((n, f) => n + f.file.size, 0), skipped = 0;
    for (const file of picked) {
      if (next.length >= MAX_PHOTOS || file.size > left) { skipped++; continue; }
      left -= file.size;
      const url = URL.createObjectURL(file);
      urls.current.push(url);
      next.push({ file, url });
    }
    setNote(skipped ? `${skipped} photo${skipped === 1 ? " was" : "s were"} left out: up to ${MAX_PHOTOS} photos and 55 MB together. You can add more after saving.` : "");
    put(next);
  };
  return (
    <div className="ap-photos">
      {files.length > 0 && (
        <ul>
          {files.map((f, i) => (
            <li key={f.url}>
              <img src={f.url} alt={`Photo ${i + 1}: ${f.file.name}`} />
              {i === 0 ? <span className="ap-cover">Cover</span> : <button type="button" className="ap-cover" onClick={() => put([f, ...files.filter((x) => x !== f)])}>Make cover</button>}
              <button type="button" className="ap-x" onClick={() => put(files.filter((x) => x !== f))} aria-label={`Remove photo ${i + 1}`}><Icon id="close" size={14} /></button>
            </li>
          ))}
        </ul>
      )}
      <label className="ap-drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); add(e.dataTransfer.files); }}>
        <Icon id="camera" size={24} />
        <b>{files.length ? "Add more photos" : "Choose photos"}</b>
        <span>or drop them here. JPG, PNG or WebP, at least 400 × 400.</span>
        <input ref={input} name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(e) => add(e.target.files)} />
      </label>
      {note && <p className="s-field__hint" role="status">{note}</p>}
      <FieldError name="photos" />
    </div>
  );
}

/** Common colours with a swatch; anything else can be typed. */
const COLOURS: [string, string][] = [["Black", "#111"], ["White", "#fff"], ["Grey", "#9aa0a6"], ["Silver", "#c9ccd1"], ["Red", "#d93025"], ["Maroon", "#7b1e2b"], ["Pink", "#f48fb1"], ["Orange", "#f28c28"],
  ["Yellow", "#f6c945"], ["Gold", "#d4a53a"], ["Green", "#2e9d5b"], ["Olive", "#7b8a3a"], ["Blue", "#2a6fdb"], ["Navy", "#14285a"], ["Sky blue", "#7cc4f2"], ["Purple", "#7e57c2"], ["Brown", "#7a5230"], ["Beige", "#e4d5b7"]];
const SIZES = ["XS", "S", "M", "L", "XL", "XXL", "Free size"];
export const swatch = (label: string) => {
  const first = label.split("/")[0].trim().toLowerCase();
  return COLOURS.find(([n]) => n.toLowerCase() === first)?.[1] ?? null;
};

/** Pick colours and sizes as chips; "Make options" turns them into one price row each (colour × size). */
function OptionBuilder({ onMake }: { onMake: (labels: string[]) => void }) {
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

/** Staff add a live category without leaving the product form. */
function NewCategory({ mains, onAdded }: { mains: Category[]; onAdded: (c: Category) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [parent, setParent] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();
  const send = () => start(async () => {
    setMsg(null);
    const r = await quickAddCategoryAction(name, parent);
    if (r.error || !r.id) { setMsg({ ok: false, text: r.error ?? "That didn't work. Try again." }); return; }
    onAdded({ id: r.id, name: r.name!, parentName: mains.find((m) => m.id === parent)?.name ?? null, top: !parent });
    setMsg({ ok: true, text: r.existing ? `“${r.name}” was already there: chosen for you.` : `“${r.name}” added and chosen.` });
    setName(""); setParent(""); setOpen(false);
  });
  return (
    <div className="pe-sug">
      {!open ? (
        <button type="button" className="pe-sug__open" onClick={() => { setOpen(true); setMsg(null); }}><Icon id="plus" size={15} /> New category</button>
      ) : (
        <div className="pe-sug__box" role="group" aria-label="New category">
          <div className="pe-sug__row">
            <input aria-label="New category name" placeholder="e.g. Baby care" value={name} maxLength={60} onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (name.trim().length >= 2) send(); } }} autoFocus />
            <select aria-label="Inside which main category" value={parent} onChange={(e) => setParent(e.target.value)}>
              <option value="">As a main category</option>
              {mains.map((m) => <option key={m.id} value={m.id}>Inside {m.name}</option>)}
            </select>
          </div>
          <div className="pe-sug__acts">
            <button type="button" className="p-btn p-btn--sm" disabled={busy || name.trim().length < 2} onClick={send}>{busy ? "Adding…" : "Add category"}</button>
            <button type="button" className="p-btn p-btn--sm p-btn--line" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </div>
      )}
      {msg && <p className={msg.ok ? "s-ok" : "s-field__err"} role={msg.ok ? "status" : "alert"}>{msg.text}</p>}
    </div>
  );
}

/** One page for the whole product: whose it is, details, photos, prices and stock. It goes on sale when saved. */
export default function AddProductForm({ suppliers, categories, canStock, canAddCategory = false }: { suppliers: { id: string; name: string }[]; categories: Category[]; canStock: boolean; canAddCategory?: boolean }) {
  const [cats, setCats] = useState(categories);
  const [cat, setCat] = useState("");
  const [builder, setBuilder] = useState(false);
  const [supplier, setSupplier] = useState("own");
  const [stockAt, setStockAt] = useState<"supplier" | "gloma">("supplier");
  const [rows, setRows] = useState<Row[]>([row(0)]);
  const nextKey = useRef(1);
  const own = supplier === "own";
  const stockOk = canStock || (!own && stockAt === "supplier");
  const set = (key: number, patch: Partial<Row>) => setRows((a) => a.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const many = rows.length > 1;
  const costLabel = own ? "Buying cost" : "Supplier price";

  const money = (r: Row, k: "cost" | "company" | "retail" | "original", label: React.ReactNode, hint: string) => (
    <div className="pe__field">
      <label htmlFor={`ap-${k}-${r.key}`}>{label}</label>
      <span className="pe__input"><span aria-hidden="true">Rs</span>
        <input id={`ap-${k}-${r.key}`} inputMode="decimal" autoComplete="off" value={r[k]} onChange={(e) => set(r.key, { [k]: e.target.value })} aria-describedby={`ap-${k}h-${r.key}`} /></span>
      <small id={`ap-${k}h-${r.key}`}>{hint}</small>
    </div>
  );
  const plain = (r: Row, k: "optionLabel" | "sku" | "weightGrams" | "stock", label: React.ReactNode, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="s-field"><label htmlFor={`ap-${k}-${r.key}`}>{label}</label>
      <input id={`ap-${k}-${r.key}`} autoComplete="off" value={r[k]} onChange={(e) => set(r.key, { [k]: e.target.value })} {...props} /></div>
  );

  return (
    <ActionForm action={staffAddProductAction} className="p-form ap">
      <input type="hidden" name="variants" value={JSON.stringify(rows.map(({ key: _key, ...r }) => ({ ...r, stock: stockOk ? r.stock : "" })))} />

      <section className="p-card" aria-labelledby="ap-who"><h2 id="ap-who">Whose product is it?</h2>
        <div className="s-field"><label htmlFor="ap-supplier">Supplier</label>
          <SupplierPicker choices={[{ id: "own", name: "Gloma Online (our own stock)" }, ...suppliers]} value={supplier} onChange={setSupplier} />
          {supplier && <span className="s-field__hint">{own ? "Goods Gloma Online bought itself. They ship from our warehouse." : "This supplier sees the product in their own portal and can edit it."}</span>}
          <FieldError name="supplier" />
        </div>
      </section>

      <section className="p-card" aria-labelledby="ap-det"><h2 id="ap-det">Details</h2>
        <div className="ap-stack">
          <div className="s-field"><label htmlFor="ap-name">Product name</label><input id="ap-name" name="name" maxLength={160} autoComplete="off" /><FieldError name="name" /></div>
          <div className="s-field"><label htmlFor="ap-cat">Category</label>
            <SearchSelect id="ap-cat" name="categoryId" value={cat} onChange={setCat} placeholder="Type to find a category"
              options={cats.map((c) => ({ value: c.id, label: c.name, sub: c.parentName ? `in ${c.parentName}` : "Main category" }))} />
            <FieldError name="categoryId" />
            {canAddCategory && <NewCategory mains={cats.filter((c) => c.top ?? !c.parentName)} onAdded={(c) => { setCats((a) => (a.some((x) => x.id === c.id) ? a : [...a, c])); setCat(c.id); }} />}
          </div>
          <div className="s-field"><label htmlFor="ap-desc">Description</label><textarea id="ap-desc" name="description" rows={5} maxLength={5000} />
            <span className="s-field__hint">What it is, size, material, what is in the box. At least 20 characters.</span><FieldError name="description" /></div>
          <details className="ap-more"><summary>More details: brand, warranty, returns, dispatch time</summary>
            <div className="p-row">
              <div className="s-field"><label htmlFor="ap-brand">Brand</label><input id="ap-brand" name="brand" maxLength={80} /></div>
              <div className="s-field"><label htmlFor="ap-origin">Origin</label><select id="ap-origin" name="origin" defaultValue=""><option value="">Not stated</option><option value="imported">Imported</option><option value="local">Locally made</option><option value="branded">Branded</option></select></div>
              <div className="s-field"><label htmlFor="ap-days">Dispatch time (working days)</label><input id="ap-days" name="dispatchDays" inputMode="numeric" placeholder="e.g. 1" /></div>
              <div className="s-field"><label htmlFor="ap-war">Warranty</label><input id="ap-war" name="warranty" maxLength={200} placeholder="e.g. 6 months" /></div>
              <div className="s-field"><label htmlFor="ap-ret">Return conditions</label><input id="ap-ret" name="returnPolicy" maxLength={1000} placeholder="e.g. Unused, within 7 days" /></div>
            </div>
          </details>
          {/* Outside the closed section, so the message is always seen. */}
          <FieldError name="dispatchDays" />
        </div>
      </section>

      <section className="p-card" aria-labelledby="ap-ph"><h2 id="ap-ph">Photos</h2><Photos /></section>

      <section className="p-card" aria-labelledby="ap-pr"><h2 id="ap-pr">Prices and stock</h2>
        {!own && (
          <fieldset className="ap-where"><legend>Where is the stock?</legend>
            <label><input type="radio" name="stockAt" value="supplier" checked={stockAt === "supplier"} onChange={() => setStockAt("supplier")} /> With the supplier</label>
            <label><input type="radio" name="stockAt" value="gloma" checked={stockAt === "gloma"} onChange={() => setStockAt("gloma")} disabled={!canStock} /> In our warehouse</label>
            <FieldError name="stockAt" />
          </fieldset>
        )}
        <div className="pe-list">
          {rows.map((r, i) => {
            const c = cents(r.cost), s = cents(r.company), t = cents(r.retail), o = cents(r.original);
            const ours = c === null || s === null ? null : s - c, theirs = s === null || t === null ? null : t - s;
            const warning = ours !== null && ours < 0 ? `The company price is below the ${costLabel.toLowerCase()}.`
              : theirs !== null && theirs < 0 ? "The retail price is below the company price, so resellers would lose money."
                : o !== null && t !== null && o <= t ? "The original price should be higher than the retail price." : null;
            return (
              <fieldset key={r.key} className="pe"><legend>{many ? <>{swatch(r.optionLabel) && <i className="ob__dot" style={{ background: swatch(r.optionLabel)! }} aria-hidden="true" />}{r.optionLabel || `Option ${i + 1}`}</> : "Price"}</legend>
                {many && plain(r, "optionLabel", "Option name", { placeholder: "e.g. Black / Large", maxLength: 80 })}
                <div className="pe__fields">
                  {money(r, "cost", costLabel, own ? "What we paid for one" : "What we pay the supplier")}
                  {money(r, "company", "Company price", "What resellers pay")}
                  {money(r, "retail", "Retail price", "What shoppers pay")}
                  {money(r, "original", <>Original price {opt}</>, "Shown struck through")}
                </div>
                <dl className="pe__split">
                  <div><dt>{costLabel}</dt><dd className="mono">{c === null ? "—" : lkr(c)}</dd></div>
                  <div><dt>Gloma Online margin</dt><dd className="mono" data-bad={ours !== null && ours < 0}>{ours === null ? "—" : lkr(ours)}</dd></div>
                  <div><dt>Reseller profit</dt><dd className="mono" data-bad={theirs !== null && theirs < 0}>{theirs === null ? "—" : lkr(theirs)}</dd></div>
                </dl>
                {warning && <p className="pe__warn" role="status">{warning}</p>}
                <div className="p-row">
                  {stockOk && plain(r, "stock", "Stock now", { inputMode: "numeric", placeholder: "0" })}
                  {plain(r, "sku", <>SKU {opt}</>, { placeholder: "Made for you if empty", spellCheck: false, maxLength: 64 })}
                  {plain(r, "weightGrams", <>Weight (g) {opt}</>, { inputMode: "numeric" })}
                </div>
                {many && <div><button type="button" className="p-btn p-btn--line p-btn--sm" onClick={() => setRows((a) => a.filter((x) => x.key !== r.key))}>Remove option {i + 1}</button></div>}
              </fieldset>
            );
          })}
        </div>
        <FieldError name="variants" />
        {builder && <OptionBuilder onMake={(labels) => {
          setRows((a) => {
            const base = a[0];
            return labels.map((l) => {
              const same = a.find((x) => x.optionLabel.toLowerCase() === l.toLowerCase());
              return same ?? { ...base, key: nextKey.current++, optionLabel: l, sku: "", stock: "" };
            });
          });
          setBuilder(false);
        }} />}
        <div className="ap-addrow">
          {!builder && <button type="button" className="p-btn p-btn--sm ap-add" onClick={() => setBuilder(true)}><span aria-hidden="true">🎨</span> Colours and sizes</button>}
          <button type="button" className="p-btn p-btn--line p-btn--sm ap-add" disabled={rows.length >= 100}
          onClick={() => { const key = nextKey.current++; setRows((a) => [...a, { ...a[a.length - 1], key, sku: "", optionLabel: "", stock: "" }]); }}>+ Add one option</button>
        </div>
      </section>

      <div className="ap-save"><button className="p-btn" type="submit">Add product</button><span>It goes on sale to resellers straight away.</span></div>
    </ActionForm>
  );
}
