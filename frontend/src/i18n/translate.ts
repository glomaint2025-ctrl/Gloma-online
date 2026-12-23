import type { Dict } from "./lang";

/**
 * English text in, translated text out. Dictionary keys are the English text with its spaces tidied;
 * {0}, {1}… stand for the parts that change ("You keep {0} on each sale").
 * Text that is not in the dictionary (product names, addresses, anything people type) comes back unchanged.
 */
type Pattern = { bits: string[]; ids: number[]; to: string; weak: boolean; at: string };
type Engine = { dict: Dict; patterns: Map<string, Pattern[]>; seen: Map<string, string | null> };

const engines = new WeakMap<Dict, Engine>();
const HOLE = /\{(\d+)\}/g;
/** Private-use characters mark the places of non-text children (elements, numbers) while a sentence is put together. */
const MARK = 0xe000;
export const mark = (i: number) => String.fromCharCode(MARK + i);
const MARKS = /[\ue000-\uf8ff]/g;
/** Short patterns such as "{0} products" only fit numbers, elements and known words, so they never touch a product name. */
const PLAIN = /^[\s\d.,:%+\-–/#()\ue000-\uf8ff]*$/;
const plain = (s: string) => PLAIN.test(s.replace(/\bRs\b|\bST-\w+/g, ""));
const head = (s: string) => s.slice(0, 2);

function engine(dict: Dict): Engine {
  const had = engines.get(dict);
  if (had) return had;
  const all: (Pattern & { size: number })[] = [];
  for (const [key, to] of Object.entries(dict)) {
    if (!/\{\d+\}/.test(key)) continue;
    const ids = [...key.matchAll(HOLE)].map((m) => Number(m[1]));
    const words = key.replace(HOLE, "");
    all.push({
      bits: key.split(/\{\d+\}/), ids, to, size: words.length,
      weak: (words.match(/\p{L}/gu)?.length ?? 0) < 10,
      at: key.indexOf("{") >= 2 ? head(key) : "",
    });
  }
  all.sort((a, b) => b.size - a.size);
  const patterns = new Map<string, Pattern[]>();
  for (const p of all) patterns.set(p.at, [...(patterns.get(p.at) ?? []), p]);
  const e = { dict, patterns, seen: new Map() };
  engines.set(dict, e);
  return e;
}

/** The changing parts of `text` when it has these fixed parts in this order. One pass, no backtracking: it runs for every text on a page. */
function fit(bits: string[], text: string): string[] | null {
  const last = bits.length - 1;
  if (!text.startsWith(bits[0]) || !text.endsWith(bits[last])) return null;
  const end = text.length - bits[last].length;
  const got: string[] = [];
  let at = bits[0].length;
  for (let i = 1; i < last; i++) {
    const next = text.indexOf(bits[i], at);
    if (next < 0) return null;
    got.push(text.slice(at, next));
    at = next + bits[i].length;
  }
  if (at > end) return null;
  got.push(text.slice(at, end));
  return got;
}

function find(e: Engine, text: string, deep: boolean, loose = false): string | null {
  const exact = e.dict[text];
  if (exact !== undefined) return exact;
  if (!deep) return null;
  // Every changing part is an element or a number: the sentence is a key as it stands.
  let n = 0;
  const marks: string[] = [];
  const asKey = text.replace(MARKS, (m) => { marks.push(m); return `{${n++}}`; });
  if (n && e.dict[asKey] !== undefined) return e.dict[asKey].replace(HOLE, (_, i) => marks[Number(i)] ?? "");
  for (const p of [...(e.patterns.get(head(text)) ?? []), ...(e.patterns.get("") ?? [])]) {
    const got = fit(p.bits, text);
    if (!got) continue;
    if (p.weak && !(loose && p.at) && !got.every((g) => plain(g) || e.dict[g.trim()] !== undefined)) continue;
    return p.to.replace(HOLE, (_, i) => {
      const part = got[p.ids.indexOf(Number(i))] ?? "";
      return find(e, part.trim(), true) ?? part;
    });
  }
  // "Drafts (3)", "· Customer", "Kandy · Delivered": each part on its own.
  const parts = text.split(/( · |^· | \(\d+\)$)/);
  if (parts.length > 1) {
    const done = parts.map((s, i) => (i % 2 ? null : find(e, s, true))); // odd ones are the separators;
    if (done.some((s) => s !== null)) return parts.map((s, i) => done[i] ?? s).join("");
  }
  return null;
}

/** A sentence whose changing parts are all marked; only a key of exactly that shape fits. */
export function lookupShape(dict: Dict, marked: string): string | null {
  const marks: string[] = [];
  const key = marked.replace(MARKS, (m) => { marks.push(m); return `{${marks.length - 1}}`; }).replace(/\s+/g, " ");
  const hit = dict[key.trim()];
  if (hit === undefined) return null;
  return `${/^\s/.test(key) ? " " : ""}${hit.replace(HOLE, (_, i) => marks[Number(i)] ?? "")}${/\s$/.test(key) ? " " : ""}`;
}

/** The translation, or null when there is none. Spaces around the text are kept. `loose` is for names of buttons ("Share {0}"). */
export function lookup(dict: Dict, raw: string, loose = false): string | null {
  if (!/[A-Za-z]/.test(raw)) return null;
  const e = engine(dict);
  const id = loose ? `\n${raw}` : raw;
  let out = e.seen.get(id);
  if (out === undefined) {
    const text = raw.replace(/\s+/g, " ").trim();
    const hit = text.length > 1200 ? (e.dict[text] ?? null) : find(e, text, true, loose);
    out = hit === null ? null : `${/^\s/.test(raw) ? " " : ""}${hit}${/\s$/.test(raw) ? " " : ""}`;
    if (e.seen.size > 5000) e.seen.clear();
    e.seen.set(id, out);
    if (hit === null && process.env.I18N_MISSES) (globalThis as { __i18nMiss?: Set<string> }).__i18nMiss?.add(text);
  }
  return out;
}
export const tr = (dict: Dict | null, s: string) => (dict && lookup(dict, s)) ?? s;
