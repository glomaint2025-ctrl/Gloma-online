"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icons";
import { FieldError } from "./ActionForm";

const MAX_PHOTOS = 10;
const MAX_UPLOAD = 55 * 1024 * 1024; // the server takes 60 MB per request; bigger photos are made smaller before sending

/** Photos chosen so far, with previews. Choosing again adds to them; the first one is the cover. Used by the add-product forms. */
export default function PhotoPicker({ min = 1 }: { min?: number }) {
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
      {min > 1 && <p className="ph-need" data-ok={files.length >= min}>{files.length >= min ? `Good: at least ${min} photos.` : `Add at least ${min} photos: the front, the back or side, and one in use. ${min - files.length} more needed.`}</p>}
      {note && <p className="s-field__hint" role="status">{note}</p>}
      <FieldError name="photos" />
    </div>
  );
}
