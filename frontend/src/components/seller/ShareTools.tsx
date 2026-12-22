"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/ui/Icons";
import ShareTiles from "./ShareTiles";

/** What a reseller uses to promote one product: their shop link, places to share it, the description and photos. */
export default function ShareTools({ name, url, text, description, photos }: { name: string; url: string; text: string; description: string; photos: string[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);
  const close = () => ref.current?.close();
  return (
    <>
      <button type="button" className="s-btn s-btn--sm s-btn--ink" onClick={() => ref.current?.showModal()} aria-label={`Share ${name}`}><Icon id="share" size={16} /> Share</button>
      <dialog ref={ref} className="d-dialog lp-share" aria-label={`Share ${name}`} onClick={(e) => { if (e.target === ref.current) close(); }}>
        <div className="d-dialog__in">
          <div className="s-drawer__head">
            <div><p className="s-label">Share and promote</p><h2 style={{ fontWeight: 600 }}>{name}</h2></div>
            <button className="s-iconbtn" type="button" onClick={close} aria-label="Close"><Icon id="close" size={18} /></button>
          </div>
          <div className="d-dialog__body lp-share__body">
            <p>Customers who open this link see your price and order from you.</p>
            <ShareTiles url={url} text={text} label="Product link in your shop" />
            <section>
              <h3>Description</h3>
              <p className="lp-share__text">{description}</p>
              <button type="button" className="s-btn s-btn--sm s-btn--line" onClick={() => { navigator.clipboard?.writeText(description).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1800); }).catch(() => {}); }}>
                <Icon id={copied ? "check" : "copy"} size={14} /> {copied ? "Copied" : "Copy description"}
              </button>
            </section>
            {photos.length > 0 && (
              <section>
                <h3>Photos</h3>
                <p>Click a photo to download it for your post.</p>
                <div className="lp-share__photos">
                  {photos.map((p, i) => (
                    <a key={p} href={`${p}?download=1`} download aria-label={`Download photo ${i + 1}`}><img src={`${p}-sm.webp`} alt="" width={120} height={120} loading="lazy" /></a>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
