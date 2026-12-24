"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ActionForm, FieldError, useFormResult } from "@/components/admin/ActionForm";
import { ArrowRight, Icon } from "@/components/ui/Icons";
import { removeShopImageAction, saveShopSettingsAction, uploadShopImageAction } from "@/server/marketplace/actions";
import { rs } from "@/store/item";
import ShopLink from "./ShopLink";

export type PreviewProduct = { id: string; name: string; href: string; photo: string | null; price: number; from: boolean; featured: boolean };

const FIELDS = ["name", "description", "brandColor", "contactEmail", "contactPhone", "whatsapp", "facebookUrl", "instagramUrl", "tiktokUrl", "deliveryPolicy", "returnPolicy"] as const;
type Field = (typeof FIELDS)[number];
export type ShopDraft = Record<Field, string>;
type Shop = { id: string; handle: string; approved: boolean; locked: boolean; logo: string | null; cover: string | null };

const COLOURS = [["#0b1638", "Navy"], ["#8f6116", "Gold"], ["#0b6b3d", "Green"], ["#1f5bd8", "Blue"], ["#a3243b", "Red"], ["#6b2f8a", "Purple"]] as const;
const CONTACTS: [Field, string, string][] = [["whatsapp", "WhatsApp", "phone"], ["contactPhone", "Call", "phone"], ["contactEmail", "Email", "link"], ["facebookUrl", "Facebook", "facebook"], ["instagramUrl", "Instagram", "camera"], ["tiktokUrl", "TikTok", "share"]];

/** The save button, always in reach, with what happened after the last save. */
function SaveBar({ dirty, onSaved }: { dirty: boolean; onSaved: () => void }) {
  const s = useFormResult();
  const ref = useRef<HTMLDivElement>(null);
  const saved = useRef(onSaved);
  useEffect(() => { saved.current = onSaved; });
  useEffect(() => {
    if (s.done && !s.error) saved.current();
    // Take the person to the first field that needs fixing.
    if (s.error) ref.current?.closest("form")?.querySelector<HTMLElement>(".s-field:has(.s-field__err) :is(input, textarea)")?.focus();
  }, [s]);
  return (
    <div className="ms-save" ref={ref} data-dirty={dirty}>
      <p role={s.error ? "alert" : "status"} data-bad={!!s.error}>{s.error ? s.error : dirty ? "You have changes to save." : s.done ? (s.code?.startsWith("moved:") ? `Saved. Your shop link is now /s/${s.code.slice(6)}. Old links still open your shop.` : "Saved. Your shop page is updated.") : "Everything is saved."}</p>
      <button className="s-btn s-btn--ink" type="submit"><Icon id="check" size={16} /> Save shop details</button>
    </div>
  );
}

/** Logo or cover: choose or drop a picture and it uploads by itself. */
function ImageBox({ shop, kind }: { shop: Shop; kind: "logo" | "cover" }) {
  const src = shop[kind];
  const hidden = <><input type="hidden" name="shopId" value={shop.id} /><input type="hidden" name="handle" value={shop.handle} /><input type="hidden" name="kind" value={kind} /></>;
  return (
    <div className={`ms-img ms-img--${kind}`}>
      <ActionForm action={uploadShopImageAction} className="ms-img__form" reset>
        {hidden}
        <label className="ms-drop" data-has={!!src}>
          {src && <img src={src} alt={`Current ${kind}`} />}
          <span><Icon id="camera" size={20} /><b>{src ? `Change ${kind}` : `Add a ${kind}`}</b><small>{kind === "logo" ? "Square, 200 × 200 or larger" : "Wide, 1000 × 300 or larger"}</small></span>
          <em>Uploading…</em>
          {!shop.locked && <input id={`img-${kind}`} name="file" type="file" accept="image/jpeg,image/png,image/webp" aria-label={src ? `Change ${kind}` : `Add a ${kind}`}
            onClick={(e) => { e.currentTarget.value = ""; }} onChange={(e) => { if (e.currentTarget.files?.length) e.currentTarget.form?.requestSubmit(); }} />}
        </label>
        <FieldError name="file" />
      </ActionForm>
      {src && !shop.locked && <ActionForm action={removeShopImageAction} className="" confirmText={`Remove your ${kind}?`} confirmYes="Yes, remove" confirmTone="bad">{hidden}<button className="d-link-btn" type="submit">Remove {kind}</button></ActionForm>}
    </div>
  );
}

/** My shop: edit the shop on one side and see it as customers will on the other. */
export default function ShopStudio({ shop, url, initial, products }: { shop: Shop; url: string; initial: ShopDraft; products: PreviewProduct[] }) {
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const set = (k: Field, v: string) => setDraft((d) => ({ ...d, [k]: v }));
  const dirty = FIELDS.some((k) => draft[k] !== saved[k]);
  const contacts = CONTACTS.filter(([k]) => draft[k].trim());

  const todo: [string, string, boolean][] = [
    ["Add a logo", "#img-logo", !!shop.logo], ["Add a cover", "#img-cover", !!shop.cover], ["Tell your story", "#sh-desc", !!saved.description.trim()],
    ["Add WhatsApp or phone", "#sh-wa", !!(saved.whatsapp || saved.contactPhone).trim()], ["Add delivery information", "#sh-del", !!saved.deliveryPolicy.trim()], ["Add a returns policy", "#sh-ret", !!saved.returnPolicy.trim()],
  ];
  const done = todo.filter((t) => t[2]).length;

  const field = (k: Field, id: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> & { area?: number } = {}) => {
    const { area, ...rest } = props;
    const common = { id, name: k, value: draft[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(k, e.target.value), maxLength: rest.maxLength, placeholder: rest.placeholder };
    return <div className="s-field"><label htmlFor={id}>{label}</label>{area ? <textarea {...common} rows={area} /> : <input {...rest} {...common} />}<FieldError name={k} /></div>;
  };

  return (
    <div className="ms">
      <aside className="ms-side">
        <section className="d-card ms-view" aria-labelledby="pv-h" style={{ ["--brand" as string]: draft.brandColor }}>
          <div className="d-card__head"><h2 id="pv-h">What customers see</h2>{shop.approved && <Link href={`/s/${shop.handle}`}>Open my shop <ArrowRight size={14} /></Link>}</div>
          <div className="rh-phone">
          <div className="ms-pv">
            <div className="ms-pv__cover">{shop.cover && <img src={shop.cover} alt="" />}</div>
            <div className="ms-pv__in">
              {shop.logo ? <img className="ms-pv__logo" src={shop.logo} alt="" /> : <span className="ms-pv__logo" aria-hidden="true">{(draft.name.trim()[0] ?? "S").toUpperCase()}</span>}
              <b>{draft.name.trim() || "Your shop name"}</b>
              <p>{draft.description.trim() || "Hand-picked from the Gloma Online catalogue. Cash on delivery, island-wide."}</p>
              {contacts.length > 0 && <ul>{contacts.map(([k, label, icon]) => <li key={k}><Icon id={icon} size={13} /> {label}</li>)}</ul>}
            </div>
          </div>
          <div className="ms-prods">
            <div><b>{products.length ? `${products.length} product${products.length === 1 ? "" : "s"} in your shop` : "No products in your shop yet"}</b>{products.length > 0 && <Link href="/seller/products">Manage</Link>}</div>
            {products.length ? (
              <>
                <ul>
                  {products.slice(0, 4).map((p) => (
                    <li key={p.id}><a href={p.href} target="_blank" rel="noopener noreferrer">
                      {p.photo ? <img src={p.photo} alt="" loading="lazy" /> : <span />}
                      {p.featured && <i>Featured</i>}
                      <b>{p.name}</b><small>{p.from && "From "}{rs(p.price)}</small>
                    </a></li>
                  ))}
                </ul>
                {products.length > 4 && <Link className="ms-prods__more" href="/seller/products">See all {products.length} products <ArrowRight size={14} /></Link>}
              </>
            ) : (
              <p>Customers see your products here. Pick some from the catalogue and set your prices. <Link className="s-btn s-btn--ink s-btn--sm" href="/shop"><Icon id="plus" size={15} /> Find products</Link></p>
            )}
          </div>
          </div>
        </section>
        <ShopLink url={url} name={saved.name} approved={shop.approved} />
      </aside>

      <div className="ms-main">
        {done < todo.length && !shop.locked && (
          <section className="ms-todo" aria-labelledby="td-h">
            <div><h2 id="td-h">Finish your shop</h2><span>{done} of {todo.length} done</span></div>
            <progress value={done} max={todo.length} aria-labelledby="td-h" />
            <ul>{todo.filter((t) => !t[2]).map(([label, to]) => <li key={to}><button type="button" onClick={() => { const el = document.querySelector<HTMLElement>(to); el?.scrollIntoView({ block: "center" }); el?.focus({ preventScroll: true }); }}><Icon id="plus" size={14} /> {label}</button></li>)}</ul>
          </section>
        )}

        <section className="d-card" aria-labelledby="img-h">
          <div className="ms-h"><h2 id="img-h">Logo and cover</h2><p>Click a box, or drop a picture on it. It saves by itself.</p></div>
          <div className="ms-imgs"><ImageBox shop={shop} kind="logo" /><ImageBox shop={shop} kind="cover" /></div>
        </section>

        <ActionForm action={saveShopSettingsAction} className="p-form ms-form">
          <input type="hidden" name="shopId" value={shop.id} /><input type="hidden" name="handle" value={shop.handle} />
          <fieldset disabled={shop.locked} style={{ display: "contents" }}>
            <section className="d-card" aria-labelledby="ab-h">
              <div className="ms-h"><h2 id="ab-h">About your shop</h2><p>The first thing customers read.</p></div>
              {field("name", "sh-name", "Shop name", { maxLength: 80 })}
              {field("description", "sh-desc", "Your story", { area: 3, maxLength: 600, placeholder: "What do you sell, and why should people buy from you?" })}
              <p className="ms-count">{draft.description.length} / 600</p>
              <fieldset className="ms-colour">
                <legend>Shop colour</legend>
                {COLOURS.map(([hex, label]) => <button key={hex} type="button" style={{ background: hex }} aria-label={label} title={label} aria-pressed={draft.brandColor.toLowerCase() === hex} onClick={() => set("brandColor", hex)}><Icon id="check" size={16} /></button>)}
                <label><input id="sh-color" name="brandColor" type="color" value={draft.brandColor} onChange={(e) => set("brandColor", e.target.value)} /> Your own colour</label>
                <FieldError name="brandColor" />
              </fieldset>
            </section>
            <section className="d-card" aria-labelledby="co-h">
              <div className="ms-h"><h2 id="co-h">Contact</h2><p>How customers reach you. Fill in only what you use.</p></div>
              <div className="p-row">
                {field("whatsapp", "sh-wa", "WhatsApp", { inputMode: "tel", placeholder: "0771234567" })}
                {field("contactPhone", "sh-phone", "Phone", { inputMode: "tel", placeholder: "0771234567" })}
              </div>
              {field("contactEmail", "sh-email", "Email", { type: "email", placeholder: "you@example.com" })}
            </section>
            <section className="d-card" aria-labelledby="so-h">
              <div className="ms-h"><h2 id="so-h">Social pages</h2><p>Paste the full link to each page. All optional.</p></div>
              {field("facebookUrl", "sh-fb", "Facebook page", { inputMode: "url", placeholder: "https://www.facebook.com/yourshop" })}
              <div className="p-row">
                {field("instagramUrl", "sh-ig", "Instagram", { inputMode: "url", placeholder: "https://www.instagram.com/yourshop" })}
                {field("tiktokUrl", "sh-tt", "TikTok", { inputMode: "url", placeholder: "https://www.tiktok.com/@yourshop" })}
              </div>
            </section>
            <section className="d-card" aria-labelledby="po-h">
              <div className="ms-h"><h2 id="po-h">Delivery and returns</h2><p>Shown at the bottom of your shop. Clear answers here mean fewer questions.</p></div>
              {field("deliveryPolicy", "sh-del", "Delivery information", { area: 3, maxLength: 2000, placeholder: "How long delivery takes, and what it costs" })}
              {field("returnPolicy", "sh-ret", "Returns policy", { area: 3, maxLength: 2000, placeholder: "When customers can return an item, and how" })}
            </section>
            {!shop.locked && <SaveBar dirty={dirty} onSaved={() => setSaved(draft)} />}
          </fieldset>
        </ActionForm>
      </div>
    </div>
  );
}
