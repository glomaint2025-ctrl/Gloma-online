/** JSX for client components: the language comes from <LangProvider>. */
import { Fragment, use } from "react";
import { DictContext } from "./context";
import { make, translateProps, type Props } from "./element";
import { wrap } from "./wrap";

function Text({ as, p }: { as: unknown; p: Props }) {
  const dict = use(DictContext);
  return make(as ?? Fragment, dict ? translateProps(dict, as ?? Fragment, p) : p);
}
export const { jsx, jsxs } = wrap(Text);
export const jsxDEV = (type: Parameters<typeof jsx>[0], props: Props, key: React.Key | undefined, isStatic: boolean) => (isStatic ? jsxs : jsx)(type, props, key);
export { Fragment };
export type { JSX } from "react";
