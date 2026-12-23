"use client";

import { use, useState } from "react";
import { LangContext } from "./context";
import { LANG_COOKIE, LANGS, toLang } from "./lang";

/** Language picker. The choice is kept in a cookie for a year, and the page loads again in that language. */
export default function LangSwitch({ className = "" }: { className?: string }) {
  const [lang, setLang] = useState(use(LangContext));
  return (
    <label className={`lang ${className}`} translate="no">
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18" /></svg>
      <span className="sr-only">Language / භාෂාව / மொழி</span>
      <b className="lang__short" aria-hidden="true" translate="no">{LANGS.find((l) => l.id === lang)?.short}</b>
      <select value={lang} onChange={(e) => {
        const next = toLang(e.target.value);
        setLang(next);
        document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
        location.reload();
      }}>
        {LANGS.map((l) => <option key={l.id} value={l.id} lang={l.id} translate="no">{l.name}</option>)}
      </select>
    </label>
  );
}
