import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { countryFromHeaders, parseAcceptLanguage, resolveVisitor } from "./visitor-region";
import type { AppLang } from "./languages";

export type VisitorHints = { country?: string; languages: string[]; language: AppLang };

/**
 * What the request says about the visitor: the country from a host header (a hint, never trusted for
 * security) and Accept-Language, plus the first language they would get. Nothing is stored or logged
 * in production; the IP address is never read.
 */
export const getVisitorHints = createServerFn({ method: "GET" }).handler(async (): Promise<VisitorHints> => {
  const headers = getRequest()?.headers;
  const found = countryFromHeaders(name => headers?.get(name));
  const languages = parseAcceptLanguage(headers?.get("accept-language"));
  if (process.env["NODE_ENV"] !== "production") console.info(`[visitor] country header: ${found ? `${found.header}=${found.code}` : "none provided by this host"}`);
  try {
    const { fetchPublicCountries } = await import("./countries.server");
    const guess = resolveVisitor({ headerCountry: found?.code, languages }, await fetchPublicCountries());
    return { country: found?.code, languages, language: guess.language };
  } catch {
    return { country: found?.code, languages, language: resolveVisitor({ languages }, []).language };
  }
});
