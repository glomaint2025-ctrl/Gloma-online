import { jsx as base, jsxs as baseS } from "react/jsx-runtime";
import { COMPONENT_ATTRS, hasText, words, type Props } from "./element";

type El = Parameters<typeof base>[0];
type Text = (p: { as: unknown; p: Props }) => React.ReactNode;

/** React's own jsx(), except that an element holding text is drawn by <Text>, which knows the reader's language. */
export function wrap(Text: Text) {
  const via = (make: typeof base) => (type: El, props: Props, key?: React.Key) => {
    const named = typeof type !== "string" && COMPONENT_ATTRS.some((a) => words(props[a]));
    if (!named && !hasText(type, props)) return make(type, props, key);
    if (named || typeof type === "string") return base(Text as El, { as: type, p: props }, key);
    // A component gets its text as an element, already in the right language.
    return base(type, { ...props, children: base(Text as El, { as: null, p: { children: props.children } }) }, key);
  };
  return { jsx: via(base), jsxs: via(baseS) };
}
