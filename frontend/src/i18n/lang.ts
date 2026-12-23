/** Languages the site can be read in. English is the source text; the others live in si.json and ta.json. */
export type Lang = "en" | "si" | "ta";
export type Dict = Record<string, string>;
export const LANGS: { id: Lang; name: string; short: string }[] = [
  { id: "en", name: "English", short: "EN" },
  { id: "si", name: "සිංහල", short: "සිං" },
  { id: "ta", name: "தமிழ்", short: "த" },
];
export const LANG_COOKIE = "gl_lang";
export const toLang = (v: string | undefined | null): Lang => (v === "si" || v === "ta" ? v : "en");
export const loadDict = async (lang: Lang): Promise<Dict | null> =>
  lang === "si" ? (await import("./si.json")).default as Dict : lang === "ta" ? (await import("./ta.json")).default as Dict : null;
