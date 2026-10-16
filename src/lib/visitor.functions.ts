import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { countryFromHeaders, parseAcceptLanguage, resolveVisitor } from "./visitor-region";
import { APP_LANGUAGES, type AppLang } from "./languages";

export type VisitorHints = { country?: string; languages: string[]; language: AppLang; saved?: AppLang; requested?: AppLang };

/** Cookie that remembers the language the visitor picked, so the server can render it first. */
export const LANG_COOKIE = "chargelink.lang";

function savedLanguage(cookie: string | null | undefined): AppLang | undefined {
  const value = (cookie ?? "").split(";").map(part => part.trim().split("=")).find(([name]) => name === LANG_COOKIE)?.[1];
  return APP_LANGUAGES.find(code => code === value);
}

/**
 * What the request says about the visitor: the country from a host header (a hint, never trusted for
 * security), Accept-Language, the first language they would get and the language they saved, if any.
 * Nothing is stored or logged; the IP address is never read.
 */
export const getVisitorHints = createServerFn({ method: "GET" }).handler(async (): Promise<VisitorHints> => {
  const headers = getRequest()?.headers;
  const found = countryFromHeaders(name => headers?.get(name));
  const languages = parseAcceptLanguage(headers?.get("accept-language"));
  const saved = savedLanguage(headers?.get("cookie"));
  try {
    const { fetchPublicCountries } = await import("./countries.server");
    const guess = resolveVisitor({ headerCountry: found?.code, languages }, await fetchPublicCountries());
    return { country: found?.code, languages, language: guess.language, saved };
  } catch {
    return { country: found?.code, languages, language: resolveVisitor({ languages }, []).language, saved };
  }
});
