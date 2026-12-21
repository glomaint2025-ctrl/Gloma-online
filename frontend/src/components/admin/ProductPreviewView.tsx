"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icons";
import { lkr } from "./money";

export type PreviewImage = { id: string; width: number; height: number; tint: string | null };
export type PreviewVariant = { id: string; optionLabel: string; recommendedCents: number | null; smartCents: number | null; originalCents: number | null };

/** The interactive part of ProductPreview: photo gallery, option picker and a shopper / reseller switch. */
export default function ProductPreviewView({ name, kicker, blurb, details, facts, images, variants }: {
  name: string; kicker: string; blurb: string; details: string[]; facts: [icon: string, label: string, value: string][];
  images: PreviewImage[]; variants: PreviewVariant[];
}) {
  const [photo, setPhoto] = useState(0);
  const [variantId, setVariantId] = useState(variants[0]?.id);
  const [as, setAs] = useState<"shopper" | "reseller">("shopper");
  const n = images.length;
  const img = images[Math.min(photo, n - 1)];
  const v = variants.find((x) => x.id === variantId) ?? variants[0];
  const retail = v?.recommendedCents ?? null, company = v?.smartCents ?? null, was = v?.originalCents ?? null;
  const go = (d: number) => setPhoto((i) => (i + d + n) % n);
  return (
    <div className="prv">
      <div className="prv__media">
        <div className="prv__stage" style={{ background: img?.tint ?? undefined }}>
          {img ? (
            <a href={`/media/products/${img.id}`} target="_blank" rel="noopener" title="Open the full-size photo">
              <img src={`/media/products/${img.id}`} alt={`${name}, photo ${photo + 1} of ${n}`} width={img.width} height={img.height} />
            </a>
          ) : <span className="prv__none"><Icon id="camera" size={28} />No photo yet</span>}
          {n > 1 && <>
            <button type="button" className="prv__arrow" onClick={() => go(-1)} aria-label="Previous photo"><Icon id="arrowLeft" size={18} /></button>
            <button type="button" className="prv__arrow prv__arrow--next" onClick={() => go(1)} aria-label="Next photo"><Icon id="arrowLeft" size={18} /></button>
          </>}
          {img && <span className="prv__size mono">{n > 1 && `${photo + 1}/${n} · `}{img.width} × {img.height}</span>}
        </div>
        {n > 1 && (
          <div className="prv__thumbs" role="group" aria-label="All photos">
            {images.map((i, k) => <button key={i.id} type="button" aria-pressed={k === photo} aria-label={`Photo ${k + 1}`} onClick={() => setPhoto(k)}><img src={`/media/products/${i.id}-sm.webp`} alt="" width={64} height={64} loading="lazy" /></button>)}
          </div>
        )}
      </div>
      <div className="prv__info">
        <div className="gx-seg" role="group" aria-label="Preview as">
          <button type="button" aria-pressed={as === "shopper"} onClick={() => setAs("shopper")}><Icon id="bag" size={15} />Shopper</button>
          <button type="button" aria-pressed={as === "reseller"} onClick={() => setAs("reseller")}><Icon id="store" size={15} />Reseller</button>
        </div>
        <p className="s-label">{kicker}</p>
        <h3>{name}</h3>
        <p className="prv__price" aria-live="polite">
          {retail === null ? <span className="prv__unset">Retail price not set yet</span> : <><b>{lkr(retail)}</b>{was !== null && was > retail && <s>{lkr(was)}</s>}</>}
        </p>
        {as === "reseller" && (
          <dl className="prv__reseller">
            <div><dt>Company price</dt><dd>{company === null ? "Not set" : lkr(company)}</dd></div>
            <div><dt>Reseller profit</dt><dd className="is-good">{company === null || retail === null ? "—" : lkr(retail - company)}</dd></div>
          </dl>
        )}
        {variants.length > 1 && (
          <div className="prv__opts" role="group" aria-label="Options">
            {variants.map((x) => <button key={x.id} type="button" aria-pressed={x.id === v?.id} onClick={() => setVariantId(x.id)}>{x.optionLabel || "Standard"}</button>)}
          </div>
        )}
        {blurb && <p>{blurb}</p>}
        {details.length > 0 && <ul className="prv__details">{details.map((d, i) => <li key={i}><Icon id="check" size={16} />{d}</li>)}</ul>}
        {facts.length > 0 && <dl className="prv__facts">{facts.map(([icon, k, val]) => <div key={k}><Icon id={icon} size={18} /><dt>{k}</dt><dd>{val}</dd></div>)}</dl>}
      </div>
    </div>
  );
}
