"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icons";
import { staffAddProductAction } from "@/server/catalog/actions";
import { ActionForm, FieldError } from "./ActionForm";
import { lkr } from "./money";

type Row = { key: number; sku: string; optionLabel: string; cost: string; company: string; retail: string; original: string; weightGrams: string; stock: string };
type Category = { id: string; name: string; parentName: string | null };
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

/** One page for the whole product: whose it is, details, photos, prices and stock. It goes on sale when saved. */
export default function AddProductForm({ suppliers, categories, canStock }: { suppliers: { id: string; name: string }[]; categories: Category[]; canStock: boolean }) {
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
          <select id="ap-supplier" name="supplier" value={supplier} onChange={(e) => setSupplier(e.target.value)}>
            <option value="own">Gloma Online (our own stock)</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <span className="s-field__hint">{own ? "Goods Gloma Online bought itself. They ship from our warehouse." : "This supplier sees the product in their own portal and can edit it."}</span>
          <FieldError name="supplier" />
        </div>
      </section>

      <section className="p-card" aria-labelledby="ap-det"><h2 id="ap-det">Details</h2>
        <div className="ap-stack">
          <div className="s-field"><label htmlFor="ap-name">Product name</label><input id="ap-name" name="name" maxLength={160} autoComplete="off" /><FieldError name="name" /></div>
          <div className="s-field"><label htmlFor="ap-cat">Category</label>
            <select id="ap-cat" name="categoryId" defaultValue=""><option value="">Choose…</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.parentName ? `${c.parentName} › ` : ""}{c.name}</option>)}
            </select>
            <FieldError name="categoryId" />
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
              <fieldset key={r.key} className="pe"><legend>{many ? `Option ${i + 1}` : "Price"}</legend>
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
        <button type="button" className="p-btn p-btn--line p-btn--sm ap-add" disabled={rows.length >= 100}
          onClick={() => { const key = nextKey.current++; setRows((a) => [...a, { ...a[a.length - 1], key, sku: "", optionLabel: "", stock: "" }]); }}>+ Add another colour or size</button>
      </section>

      <div className="ap-save"><button className="p-btn" type="submit">Add product</button><span>It goes on sale to resellers straight away.</span></div>
    </ActionForm>
  );
}
