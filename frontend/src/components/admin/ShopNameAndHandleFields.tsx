"use client";

import { useState } from "react";
import { FieldError } from "./ActionForm";

function slugifyHandle(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

/** Auto-fills the Shop link (handle) from Shop name while still allowing manual edits. */
export default function ShopNameAndHandleFields() {
  const [shopName, setShopName] = useState("");
  const [handle, setHandle] = useState("");
  const [edited, setEdited] = useState(false);

  return (
    <>
      <div className="s-field">
        <label htmlFor="na-shop">Shop name</label>
        <input
          id="na-shop"
          name="shopName"
          maxLength={60}
          value={shopName}
          onChange={(e) => {
            const next = e.target.value;
            setShopName(next);
            if (!edited) setHandle(slugifyHandle(next));
          }}
        />
        <FieldError name="shopName" />
      </div>
      <div className="s-field">
        <label htmlFor="na-handle">Shop link (made from the name; leave empty to make it automatically)</label>
        <input
          id="na-handle"
          name="handle"
          maxLength={40}
          placeholder="e.g. siriwardhana-store"
          value={handle}
          onChange={(e) => {
            setEdited(true);
            setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
          }}
        />
        <span className="o-sub">glomaonline.lk/s/{handle || "your-shop"} — letters, numbers and hyphens.</span>
        <FieldError name="handle" />
      </div>
    </>
  );
}
