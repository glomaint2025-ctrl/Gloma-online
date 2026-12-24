"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ActionForm, FieldError } from "./ActionForm";
import CategoryPicker, { type Cat } from "./CategoryPicker";
import { OptionBuilder, OptionField } from "./OptionPicker";
import PhotoPicker from "./PhotoPicker";
import { createProductAction, updateProductAction } from "@/server/catalog/actions";

type V = { id?: string; sku: string; optionLabel: string; cost: string; weightGrams: string; recommended: string; minPrice: string; active: boolean; stock?: string };
const BLANK: V = { sku: "", optionLabel: "", cost: "", weightGrams: "", recommended: "", minPrice: "", active: true, stock: "" };
const opt = <span style={{ fontWeight: 400, color: "var(--muted)" }}>(optional)</span>;

/** Product details and variants (SKU, option, supplier price, weight). Prices are typed in rupees and stored as cents. */
export default function ProductEditor({ organizationId, product, categories, locked, staff, standardDelivery }: {
  organizationId: string;
  product?: {
    id: string; name: string; description: string; brand: string | null; categoryId: string | null; variants: V[];
    origin: string | null; warranty: string | null; returnPolicy: string | null; deliveryCharge: string;
  };
  categories: Cat[];
  locked?: boolean;
  standardDelivery?: string | null; // what customers pay when the product has no charge of its own
  staff?: boolean; // Gloma Online staff editing: retail prices are set in the price editor instead
}) {
  const [vs, setVs] = useState<V[]>(product?.variants.length ? product.variants : [BLANK]);
  const [cat, setCat] = useState(product?.categoryId ?? "");
  const [fresh, setFresh] = useState(-1); // the row "Add another option" just made
  const [builder, setBuilder] = useState(false);
  // Saving gives new options their ids: take them over, or saving again would add the same options twice.
  const saved = product?.variants.map((v) => v.id).join() ?? "";
  const known = useRef(saved);
  useEffect(() => { if (known.current !== saved && product) { known.current = saved; setVs(product.variants); setFresh(-1); } }, [saved, product]);
  /** One row per chosen colour and size, with the prices already typed. Saved options and named ones stay. */
  const make = (labels: string[]) => {
    setVs((a) => {
      const kept = a.filter((v) => v.id || v.optionLabel.trim());
      const has = new Set(kept.map((v) => v.optionLabel.trim().toLowerCase()));
      const { cost, weightGrams, recommended, minPrice } = a[0];
      return [...kept, ...labels.filter((l) => !has.has(l.toLowerCase())).map((optionLabel) => ({ ...BLANK, optionLabel, cost, weightGrams, recommended, minPrice }))].slice(0, 100);
    });
    setFresh(-1);
    setBuilder(false);
  };
  const set = (i: number, patch: Partial<V>) => setVs((a) => a.map((v, j) => (j === i ? { ...v, ...patch } : v)));
  return (
    <ActionForm action={product ? updateProductAction : createProductAction} success="Saved.">
      <input type="hidden" name="organizationId" value={organizationId} />
      {product && <input type="hidden" name="productId" value={product.id} />}
      <input type="hidden" name="variants" value={JSON.stringify(vs.map((v) => ({ ...v, id: v.id || undefined })))} />
      <fieldset disabled={locked} style={{ display: "contents" }}>
        <div className="s-field"><label htmlFor="pe-name">Product name</label><input id="pe-name" name="name" defaultValue={product?.name} maxLength={160} /><FieldError name="name" /></div>
        <div>
          <CategoryPicker id="pe-cat" cats={categories} value={cat} onChange={setCat} />
          {!staff && !locked && <p className="s-field__hint" style={{ marginTop: ".4rem" }}><span>Can&apos;t find your category?</span> <Link href="/supplier/help" style={{ textDecoration: "underline" }}>Ask Gloma Online to add it</Link></p>}
        </div>
        <div className="p-row">
          <div className="s-field"><label htmlFor="pe-brand">Brand {opt}</label><input id="pe-brand" name="brand" defaultValue={product?.brand ?? ""} maxLength={80} /></div>
        </div>
        <div className="p-row">
          <div className="s-field">
            <label htmlFor="pe-origin">Origin {opt}</label>
            <select id="pe-origin" name="origin" defaultValue={product?.origin ?? ""}>
              <option value="">Not stated</option><option value="imported">Imported</option><option value="local">Locally made</option><option value="branded">Branded</option>
            </select>
          </div>
          <div className="s-field"><label htmlFor="pe-ship">Delivery charge (Rs) {opt}</label><input id="pe-ship" name="deliveryCharge" inputMode="decimal" defaultValue={product?.deliveryCharge ?? ""} placeholder="e.g. 350" aria-describedby="pe-ship-h" />
            <span className="s-field__hint" id="pe-ship-h">{standardDelivery ? `What the customer pays for delivery. Empty = the standard charge (${standardDelivery}). 0 = free.` : "What the customer pays for delivery. Empty = the standard charge. 0 = free."}</span>
            <FieldError name="deliveryCharge" /></div>
        </div>
        <div className="p-row">
          <div className="s-field"><label htmlFor="pe-warranty">Warranty {opt}</label><input id="pe-warranty" name="warranty" defaultValue={product?.warranty ?? ""} maxLength={200} placeholder="e.g. 6 months supplier warranty" /></div>
          <div className="s-field"><label htmlFor="pe-returns">Return conditions {opt}</label><input id="pe-returns" name="returnPolicy" defaultValue={product?.returnPolicy ?? ""} maxLength={1000} placeholder="e.g. Unused, in original box, within 7 days" /></div>
        </div>
        <div className="s-field">
          <label htmlFor="pe-desc">Description</label>
          <textarea id="pe-desc" name="description" rows={5} defaultValue={product?.description} maxLength={5000} />
          <span className="s-field__hint">What it is, size, material, what is in the box. At least 20 characters before review.</span>
          <FieldError name="description" />
        </div>
        {!product && <div className="s-field"><p className="s-label">Photos</p><PhotoPicker min={3} /></div>}
        <div>
          <p className="s-label" style={{ marginBottom: ".5rem" }}>{staff ? "Options · supplier price per unit" : "Price and options"}</p>
          <p className="s-field__hint" style={{ marginBottom: ".6rem" }}>{staff ? "Company and retail prices are set under Prices. A new option goes on sale after you approve it with its prices." : <>One product can have several options, such as colours or sizes. Give each its own price{product ? "" : " and quantity"}.</>}{product && !staff && <> <span>Change how many you have in</span> <Link href="/supplier/inventory" style={{ textDecoration: "underline" }}>Inventory</Link>.</>}</p>
          <div className="p-variants">
            {vs.map((v, i) => (
              <div key={v.id ?? `n${i}`} className="p-variant" data-off={!v.active} data-fresh={i === fresh || undefined}>
                {vs.length > 1 && <p className="p-variant__t">{v.optionLabel.trim() || `Option ${i + 1}`}</p>}
                <div className="s-field"><label htmlFor={`v-sku-${i}`}>SKU {opt}</label><input id={`v-sku-${i}`} value={v.sku} placeholder="Made for you if empty" onChange={(e) => set(i, { sku: e.target.value })} spellCheck={false} /><span className="s-field__hint">Your own code for this item.</span></div>
                <div className="s-field"><label htmlFor={`v-opt-${i}`}>Option {vs.length === 1 && opt}</label><OptionField id={`v-opt-${i}`} value={v.optionLabel} onChange={(optionLabel) => set(i, { optionLabel })} fresh={i === fresh} /><span className="s-field__hint">Colour, size or type.</span></div>
                <div className="s-field"><label htmlFor={`v-cost-${i}`}>{staff ? "Supplier price (Rs)" : "Your price (Rs)"}</label><input id={`v-cost-${i}`} value={v.cost} inputMode="decimal" placeholder="1250.00" onChange={(e) => set(i, { cost: e.target.value })} /><span className="s-field__hint">{staff ? "What we pay the supplier" : "What Gloma Online pays you for one."}</span></div>
                {!staff && !v.id && <div className="s-field"><label htmlFor={`v-qty-${i}`}>Quantity</label><input id={`v-qty-${i}`} value={v.stock ?? ""} inputMode="numeric" placeholder="e.g. 25" onChange={(e) => set(i, { stock: e.target.value })} /><span className="s-field__hint">How many you have now. 0 if none yet.</span></div>}
                <div className="s-field"><label htmlFor={`v-w-${i}`}>Weight (g) {opt}</label><input id={`v-w-${i}`} value={v.weightGrams} inputMode="numeric" onChange={(e) => set(i, { weightGrams: e.target.value })} /><span className="s-field__hint">With the packing.</span></div>
                {!staff && <div className="s-field"><label htmlFor={`v-rrp-${i}`}>Suggested retail (Rs) {opt}</label><input id={`v-rrp-${i}`} value={v.recommended} inputMode="decimal" onChange={(e) => set(i, { recommended: e.target.value })} /><span className="s-field__hint">What a shopper should pay.</span></div>}
                <div className="s-field"><label htmlFor={`v-min-${i}`}>Lowest selling price (Rs) {opt}</label><input id={`v-min-${i}`} value={v.minPrice} inputMode="decimal" onChange={(e) => set(i, { minPrice: e.target.value })} /><span className="s-field__hint">Resellers can&apos;t sell below this.</span></div>
                {(v.id || vs.length > 1) && <div>
                  {v.id
                    ? <button type="button" className="p-btn p-btn--line p-btn--sm" onClick={() => set(i, { active: !v.active })}>{v.active ? "Turn off" : "Turn on"}</button>
                    : <button type="button" className="p-btn p-btn--line p-btn--sm" onClick={() => { setFresh(-1); setVs((a) => a.filter((_, j) => j !== i)); }}>Remove</button>}
                </div>}
              </div>
            ))}
          </div>
          <div><FieldError name="variants" /></div>
          {builder && <OptionBuilder onMake={make} />}
          <div className="ap-addrow" style={{ marginTop: ".6rem" }}>
          {!builder && <button type="button" className="p-btn p-btn--sm" onClick={() => setBuilder(true)}>Add many colours and sizes</button>}
          <button type="button" className="p-btn p-btn--line p-btn--sm" onClick={() => {
            const { cost, weightGrams, recommended, minPrice } = vs[vs.length - 1];
            setFresh(vs.length);
            setVs([...vs, { ...BLANK, cost, weightGrams, recommended, minPrice }]); // same prices to start with
          }} disabled={vs.length >= 100}>+ Add another option</button>
          </div>
        </div>
        <div className="ap-save"><button className="p-btn" type="submit">{product ? "Save changes" : "Add product"}</button>{!product && <span>Gloma Online checks it and approves it before resellers see it.</span>}</div>
      </fieldset>
    </ActionForm>
  );
}
