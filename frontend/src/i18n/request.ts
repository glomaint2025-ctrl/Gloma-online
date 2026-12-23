import { cache } from "react";
import { cookies } from "next/headers";
import { LANG_COOKIE, loadDict, toLang } from "./lang";

export const requestLang = cache(async () => toLang((await cookies()).get(LANG_COOKIE)?.value));
export const requestDict = cache(async () => loadDict(await requestLang()));
