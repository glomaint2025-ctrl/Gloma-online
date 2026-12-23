"use client";

import "@/styles/reseller.css";
import { useEffect, useRef, useState } from "react";
import { ActionForm, FieldError, useFormResult } from "@/components/admin/ActionForm";
import { Icon } from "@/components/ui/Icons";
import { addListingAction, updateListingAction } from "@/server/marketplace/actions";
import { rs } from "@/store/item";

export type DialogVariant = { id: string; label: string; smart: number; lowest: number; recommended: number | null; stock: number; price: number | null };
export type DialogProduct = { id: string; name: string; thumb: string; supplierDescription: string; variants: DialogVariant[] };

/** Closes the dialog once the action succeeds (the page behind it has been refreshed by then). */
function CloseOnDone({ close }: { close: () => void }) {
  const s = useFormResult();
  useEffect(() => { if (s.done && !s.error) { const t = window.setTimeout(close, 900); return () => window.clearTimeout(t); } }, [s, close]);
  return null;
}

/**
 * Add a product to the shop, or edit a listing: one selling price per option, live profit per sale.
 * The figures here are for guidance; the server checks every price again (never below the lowest allowed).
 */
export default function ListingDialog({ mode, shopId, handle, product, listing, label, round, tried, className }: {
  mode: "add" | "edit"; shopId: string; handle: string; product: DialogProduct;
  listing?: { id: string; title: string | null; description: string | null; featured: boolean; stockLimit?: number | null };
  label?: string;
  tried?: Record<string, number>; // prices already tried on the page, by option
  className?: string; // the button's look, in place of the usual one
  round?: boolean; // a round cart button (reseller product cards)
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const start = () => Object.fromEntries(product.variants.map((v) => [v.id, String(tried?.[v.id] ?? v.price ?? v.recommended ?? v.lowest)]));
  const [prices, setPrices] = useState<Record<string, string>>(start);
  const open = () => { setPrices(start()); ref.current?.showModal(); };
  const close = () => ref.current?.close();
  const t = mode === "add" ? `Add ${product.name} to your shop` : `Edit ${product.name}`;

  return (
    <>
      {round ? (
        <button type="button" className="lp-cartbtn" onClick={open} aria-label={t} title={t}><Icon id="cartPlus" size={22} /></button>
      ) : (
        <button type="button" className={className ?? `s-btn s-btn--sm ${mode === "add" ? "s-btn--ink" : "s-btn--line d-edit"}`} onClick={open} aria-label={t}>
          <Icon id={mode === "add" ? "plus" : "sliders"} size={15} /> {label ?? (mode === "add" ? "Add" : "Edit")}
        </button>
      )}
      <dialog ref={ref} className="d-dialog rh-ld" aria-label={t} onClick={(e) => { if (e.target === ref.current) close(); }}>
        <ActionForm action={mode === "add" ? addListingAction : updateListingAction} className="d-dialog__in">
          <CloseOnDone close={close} />
          <input type="hidden" name="shopId" value={shopId} />
          <input type="hidden" name="handle" value={handle} />
          <input type="hidden" name="productId" value={product.id} />
          {listing && <input type="hidden" name="listingId" value={listing.id} />}
          <input type="hidden" name="prices" value={JSON.stringify(product.variants.map((v) => ({ variantId: v.id, price: prices[v.id] ?? "" })))} />
          <button className="rh-x" type="button" onClick={close} aria-label="Close"><Icon id="close" size={20} /></button>
          <div className="rh-ld__img">{product.thumb ? <img src={product.thumb} alt="" /> : <Icon id="box" size={40} />}</div>
          <div className="d-dialog__body">
            <h2>{product.name}</h2>
            {product.variants.map((v, i) => {
              const n = Number(prices[v.id]);
              const ok = Number.isFinite(n) && n > 0;
              const prof = ok ? Math.round((n - v.smart) * 100) / 100 : null;
              const min = Math.ceil(v.lowest / 10) * 10, max = Math.ceil(Math.max((v.recommended ?? 0) * 1.4, (v.price ?? 0) * 1.2, v.lowest * 1.3) / 50) * 50;
              const set = (x: string) => setPrices((p) => ({ ...p, [v.id]: x }));
              return (
                <fieldset key={v.id} className="lp-var">
                  <legend className={product.variants.length > 1 ? undefined : "sr-only"}>{v.label}<span> · {v.stock > 0 ? `${v.stock} in stock` : "out of stock"}</span></legend>
                  <p className="rh-ld__earn" aria-live="polite"><span>You earn on each sale</span><b className="rh-num" data-loss={(prof !== null && prof < 0) || undefined}>{prof === null ? "—" : prof < 0 ? `−${rs(-prof)}` : rs(prof)}</b></p>
                  <input className="rh-range" type="range" min={min} max={Math.max(max, min + 50)} step={10} value={ok ? n : min} onChange={(e) => set(e.target.value)} aria-label="Slide to change your price" />
                  <div className="s-field">
                    <label htmlFor={`lp-${product.id}-${i}`}>Your selling price (Rs)</label>
                    <input id={`lp-${product.id}-${i}`} inputMode="decimal" value={prices[v.id] ?? ""} onChange={(e) => set(e.target.value)}
                      aria-invalid={ok && n < v.lowest} />
                    {ok && n < v.lowest && <span className="s-field__err">Below the lowest allowed price ({rs(v.lowest)}).</span>}
                  </div>
                  <dl className="lp-facts">
                    <div><dt>You pay</dt><dd>{rs(v.smart)}</dd></div>
                    <div><dt>Lowest allowed</dt><dd>{rs(v.lowest)}</dd></div>
                    <div><dt>Suggested price</dt><dd>{v.recommended !== null ? rs(v.recommended) : "—"}</dd></div>
                  </dl>
                </fieldset>
              );
            })}
            <p className="rh-ld__note">Before delivery and other fees.</p>
            <FieldError name="prices" />
            {mode === "edit" && listing && (
              <details className="rh-ld__more">
                <summary>Title, description and stock <Icon id="chevron" size={16} /></summary>
                <div className="s-field">
                  <label htmlFor={`lt-${listing.id}`}>Title in your shop <span style={{ fontWeight: 400, color: "var(--muted)" }}>(optional)</span></label>
                  <input id={`lt-${listing.id}`} name="title" defaultValue={listing.title ?? ""} maxLength={160} placeholder={product.name} />
                </div>
                <div className="s-field">
                  <label htmlFor={`ld-${listing.id}`}>Your description <span style={{ fontWeight: 400, color: "var(--muted)" }}>(optional; empty uses the supplier&apos;s)</span></label>
                  <textarea id={`ld-${listing.id}`} name="description" rows={6} defaultValue={listing.description ?? ""} maxLength={5000} placeholder={product.supplierDescription.slice(0, 300)} />
                </div>
                <div className="s-field">
                  <label htmlFor={`ls-${listing.id}`}>Stock to show <span style={{ fontWeight: 400, color: "var(--muted)" }}>(optional)</span></label>
                  <input id={`ls-${listing.id}`} name="stockLimit" inputMode="numeric" pattern="[0-9]*" defaultValue={listing.stockLimit ?? ""} maxLength={6} placeholder="All the supplier has" />
                  <span className="s-field__hint">Your shop shows at most this many of each option, even if the supplier has more. Leave empty to show all.</span>
                  <FieldError name="stockLimit" />
                </div>
                <label className="lp-check"><input type="checkbox" name="featured" defaultChecked={listing.featured} /> Feature at the top of my shop</label>
              </details>
            )}
          </div>
          <div className="s-sum">
            <button className="s-btn s-btn--line s-btn--sm" type="button" onClick={close}>Cancel</button>
            <button className="s-btn s-btn--ink s-btn--sm" type="submit"><Icon id="check" size={15} /> {mode === "add" ? "Add to my shop" : "Save"}</button>
          </div>
        </ActionForm>
      </dialog>
    </>
  );
}
