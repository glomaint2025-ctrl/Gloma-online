/** JSX for server components: the language comes from the reader's cookie. */
import { Fragment, use } from "react";
import { make, translateProps, type Props } from "./element";
import { requestDict } from "./request";
import { wrap } from "./wrap";

function Text({ as, p }: { as: unknown; p: Props }) {
  const dict = use(requestDict());
  return make(as ?? Fragment, dict ? translateProps(dict, as ?? Fragment, p) : p);
}
export const { jsx, jsxs } = wrap(Text);
export const jsxDEV = (type: Parameters<typeof jsx>[0], props: Props, key: React.Key | undefined, isStatic: boolean) => (isStatic ? jsxs : jsx)(type, props, key);
export { Fragment };
export type { JSX } from "react";
