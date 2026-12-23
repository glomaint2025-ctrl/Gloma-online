"use client";

import { use } from "react";
import { DictContext, LangContext } from "./context";
import { loadDict, type Dict, type Lang } from "./lang";

const loading = new Map<Lang, Promise<Dict | null>>();
function dictFor(lang: Lang) {
  const had = loading.get(lang);
  if (had) return had;
  const p = loadDict(lang);
  loading.set(lang, p);
  return p;
}

/** English readers download no dictionary; the others get only their own. */
export default function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext value={lang}><DictContext value={lang === "en" ? null : use(dictFor(lang))}>{children}</DictContext></LangContext>;
}
