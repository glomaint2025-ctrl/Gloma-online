"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icons";
import ShareTiles from "./ShareTiles";

type Style = "short" | "full";

/** A post ready for Facebook, WhatsApp or Instagram: what it is, the price, how to order and the link. */
function makePost(style: Style, name: string, price: string | undefined, description: string, url: string) {
  const text = description.replace(/\s+\n/g, "\n").trim();
  const first = (text.split(/\n{2,}/)[0] ?? "").split("\n").slice(0, 3).join("\n");
  const body = style === "short" ? (first.length > 220 ? `${first.slice(0, 217).replace(/\s+\S*$/, "")}…` : first) : text;
  return [
    `✨ ${name}`,
    body,
    [price && `💰 Price: ${price}`, "🚚 Island-wide delivery", "💵 Cash on delivery: pay when it arrives"].filter(Boolean).join("\n"),
    `🛒 Order here: ${url}`,
    style === "full" ? "#SriLanka #OnlineShopping #CashOnDelivery" : "",
  ].filter(Boolean).join("\n\n");
}

/** A product photo as a JPG file, which every app accepts (the shop keeps photos as WebP). */
async function asJpeg(src: string, name: string): Promise<File> {
  const blob = await fetch(`${src}?download=1`).then((r) => { if (!r.ok) throw new Error("photo"); return r.blob(); });
  const bmp = await createImageBitmap(blob);
  const c = document.createElement("canvas");
  c.width = bmp.width; c.height = bmp.height;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0);
  const jpg = await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("photo"))), "image/jpeg", 0.92));
  return new File([jpg], `${name}.jpg`, { type: "image/jpeg" });
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "photo";

/**
 * What a reseller uses to sell one product on social media: the supplier's photos (pick, download, or send straight to an app),
 * a ready-made post to copy or edit, and their shop link with places to share it.
 */
export default function ShareTools({ name, url, text, description, photos, price, label = "Share", line }: {
  name: string; url: string; text: string; description: string; photos: string[]; price?: string; label?: string; line?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [style, setStyle] = useState<Style>("short");
  const made = useMemo(() => makePost(style, name, price, description, url), [style, name, price, description, url]);
  const [post, setPost] = useState(made);
  useEffect(() => setPost(made), [made]);
  const [picked, setPicked] = useState<Set<string>>(() => new Set(photos));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [canSend, setCanSend] = useState(false);
  useEffect(() => {
    try { setCanSend(typeof navigator.canShare === "function" && navigator.canShare({ files: [new File([""], "a.jpg", { type: "image/jpeg" })] })); } catch { setCanSend(false); }
  }, []);
  const close = () => ref.current?.close();
  const say = (m: string) => { setNote(m); window.setTimeout(() => setNote((n) => (n === m ? "" : n)), 3500); };
  const chosen = photos.filter((p) => picked.has(p));
  const toggle = (p: string) => setPicked((s) => { const n = new Set(s); if (n.has(p)) n.delete(p); else n.add(p); return n; });

  const copy = async (m = "Post copied. Paste it in Facebook, WhatsApp or Instagram.") => {
    try { await navigator.clipboard.writeText(post); say(m); return true; } catch { say("Couldn't copy. Select the text and copy it."); return false; }
  };
  const files = () => Promise.all(chosen.map((p, i) => asJpeg(p, `${slug(name)}-${i + 1}`)));
  const download = async () => {
    if (!chosen.length) return say("Pick at least one photo.");
    setBusy(true);
    try {
      for (const f of await files()) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(f); a.download = f.name; document.body.append(a); a.click(); a.remove();
        window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        await new Promise((r) => window.setTimeout(r, 250)); // browsers allow several downloads when spaced out
      }
      say(`${chosen.length} photo${chosen.length === 1 ? "" : "s"} saved.`);
    } catch { say("Couldn't save the photos. Try again."); } finally { setBusy(false); }
  };
  const send = async () => {
    if (!chosen.length) return say("Pick at least one photo.");
    setBusy(true);
    try {
      await navigator.clipboard?.writeText(post).catch(() => {});
      const fs = await files();
      await navigator.share({ files: fs, text: post, title: name });
      say("Sent. If the text is missing, paste it: it is copied.");
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") say("Couldn't open sharing. Save the photos and copy the post instead.");
    } finally { setBusy(false); }
  };

  return (
    <>
      <button type="button" className={`s-btn s-btn--sm ${line ? "s-btn--line" : "s-btn--ink"}`} onClick={() => ref.current?.showModal()} aria-label={`Share ${name}`}><Icon id="share" size={16} /> {label}</button>
      <dialog ref={ref} className="d-dialog lp-share pk" aria-label={`Share ${name}`} onClick={(e) => { if (e.target === ref.current) close(); }}>
        <div className="d-dialog__in">
          <div className="pk-head">
            {photos[0] && <img src={`${photos[0]}-sm.webp`} alt="" width={56} height={56} />}
            <div><p>Post and sell</p><h2>{name}</h2>{price && <small>Your price {price}</small>}</div>
            <button className="cd-close" type="button" onClick={close} aria-label="Close"><Icon id="close" size={20} /></button>
          </div>
          <div className="d-dialog__body pk-body">
            <ol className="pk-steps">
              <li>
                <h3><span>1</span> Pick photos</h3>
                {photos.length > 0 ? (
                  <>
                    <div className="pk-photos">
                      {photos.map((p, i) => (
                        <button key={p} type="button" aria-pressed={picked.has(p)} onClick={() => toggle(p)} aria-label={`Photo ${i + 1}`}>
                          <img src={`${p}-sm.webp`} alt="" width={120} height={120} loading="lazy" />
                          <i><Icon id="check" size={14} /></i>
                        </button>
                      ))}
                    </div>
                    <p className="pk-hint">{chosen.length} of {photos.length} picked · saved as JPG, ready for any app</p>
                  </>
                ) : <p className="pk-hint">This product has no photos.</p>}
              </li>
              <li>
                <h3><span>2</span> Your post</h3>
                <div className="pk-style" role="group" aria-label="Post style">
                  <button type="button" aria-pressed={style === "short"} onClick={() => setStyle("short")}>Short</button>
                  <button type="button" aria-pressed={style === "full"} onClick={() => setStyle("full")}>Full details</button>
                </div>
                <textarea className="pk-text" value={post} onChange={(e) => setPost(e.target.value)} rows={9} aria-label="Post text" maxLength={8000} />
                <p className="pk-hint">Change anything you like. Your link is already in it.</p>
              </li>
              <li>
                <h3><span>3</span> Post it</h3>
                <div className="pk-go">
                  {canSend && photos.length > 0 && (
                    <button type="button" className="pk-main" onClick={send} disabled={busy}><Icon id="share" size={18} /> {busy ? "Getting photos…" : "Share photos and post"}</button>
                  )}
                  <button type="button" className={canSend ? "pk-line" : "pk-main"} onClick={() => copy()}><Icon id="copy" size={17} /> Copy post</button>
                  {photos.length > 0 && <button type="button" className="pk-line" onClick={download} disabled={busy}><Icon id="download" size={17} /> {busy ? "Saving…" : chosen.length === 1 ? "Save photo" : `Save ${chosen.length} photos`}</button>}
                </div>
                <p className="pk-note" role="status" aria-live="polite">{note}</p>
                <details className="pk-more">
                  <summary>Share only the link <Icon id="chevron" size={15} /></summary>
                  <ShareTiles url={url} text={text} label="Product link in your shop" />
                </details>
                <p className="pk-hint"><b>Facebook tip:</b> save the photos, start a new post, add the photos, then paste the post text.</p>
              </li>
            </ol>
          </div>
        </div>
      </dialog>
    </>
  );
}
