import { type ReactNode } from "react";
import { jsx, jsxs } from "react/jsx-runtime";
import type { Dict } from "./lang";
import { lookup, lookupShape, mark, tr } from "./translate";

export type Props = Record<string, unknown> & { children?: ReactNode };
const ATTRS = ["placeholder", "title", "aria-label", "alt", "label"];
/** Handed on as they are by components such as <Link>, which draw their own element. */
export const COMPONENT_ATTRS = ["aria-label", "placeholder", "alt"];
const SKIP = new Set(["script", "style", "pre", "code", "svg", "path", "noscript"]);
export const words = (v: unknown): v is string => typeof v === "string" && /[A-Za-z]{2}/.test(v);

/** Does this element carry text of its own that may need translating? */
export function hasText(type: unknown, p: Props): boolean {
  if (typeof type === "string") {
    if (SKIP.has(type) || p.translate === "no") return false;
    if (ATTRS.some((a) => words(p[a]))) return true;
    if (type === "textarea") return false; // its text is what the person typed
  }
  const c = p.children;
  return words(c) || (Array.isArray(c) && c.some(words));
}

export function translateChildren(dict: Dict, children: ReactNode): ReactNode {
  if (typeof children === "string") return tr(dict, children);
  if (!Array.isArray(children)) return children;
  // One sentence made of several pieces: translate it whole, so the word order can change.
  // Fixed words and values take turns ("Order ", ref): try both ways of telling which strings are the values.
  const shape = (first: 0 | 1) => {
    let run = 0;
    return children.map((c, i) => {
      if (typeof c !== "string") { run = 0; return mark(i); }
      return run++ % 2 === first ? c : mark(i);
    }).join("");
  };
  const hit = lookupShape(dict, shape(0)) ?? lookupShape(dict, shape(1))
    ?? lookup(dict, children.map((c, i) => (typeof c === "string" ? c : mark(i))).join(""));
  if (hit === null) return children.map((c) => (typeof c === "string" ? tr(dict, c) : c));
  const out: ReactNode[] = [];
  let text = "";
  for (const ch of hit) {
    const i = ch.charCodeAt(0) - 0xe000;
    if (i >= 0 && i < children.length) { if (text) out.push(text); text = ""; out.push(typeof children[i] === "string" ? tr(dict, children[i]) : children[i]); } else text += ch;
  }
  if (text) out.push(text);
  return out;
}

/** The same props with the text in them translated. */
export function translateProps(dict: Dict, type: unknown, p: Props): Props {
  const next: Props = { ...p };
  if (typeof type === "string") {
    for (const a of ATTRS) if (words(p[a])) next[a] = lookup(dict, p[a] as string, true) ?? p[a];
    if (type === "textarea") return next;
    // An <option> without a value sends its text: keep sending the English one.
    if (type === "option" && p.value === undefined && typeof p.children === "string") next.value = p.children;
  }
  else for (const a of COMPONENT_ATTRS) if (words(p[a])) next[a] = lookup(dict, p[a] as string, true) ?? p[a];
  if (p.children !== undefined) next.children = translateChildren(dict, p.children);
  return next;
}

export const make = (type: unknown, p: Props) =>
  (Array.isArray(p.children) ? jsxs : jsx)(type as Parameters<typeof jsx>[0], p);
