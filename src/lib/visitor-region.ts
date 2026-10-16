import { APP_LANGUAGES, type AppLang } from "./languages";

/** Request headers a host may set with the visitor's country, in the order they are tried. */
export const COUNTRY_HEADERS = ["cf-ipcountry", "x-vercel-ip-country", "x-country", "x-country-code"] as const;

/** Only the fields of a countries row that detection needs. */
export type DetectionCountry = { code: string; languages: readonly string[]; default_language: string; time_zone?: string };

export type VisitorSignals = {
  /** Two-letter code from a host header; a hint only, never used for security. */
  headerCountry?: string;
  /** IANA zone from the browser. */
  timeZone?: string;
  /** Preferred languages, most preferred first (navigator.languages or Accept-Language). */
  languages?: readonly string[];
};

const appLang = (value: string | undefined): AppLang | undefined => APP_LANGUAGES.find(l => l === value);
const baseOf = (tag: string) => tag.toLowerCase().split(/[-_]/)[0] ?? "";

/** First valid two-letter country code among the host headers; Cloudflare's XX and T1 mean unknown. */
export function countryFromHeaders(get: (name: string) => string | null | undefined): { code: string; header: string } | undefined {
  for (const header of COUNTRY_HEADERS) {
    const code = get(header)?.trim().toUpperCase();
    if (code && /^[A-Z]{2}$/.test(code) && code !== "XX" && code !== "T1") return { code, header };
  }
  return undefined;
}

/** Languages of an Accept-Language header as base codes, highest quality first, without duplicates. */
export function parseAcceptLanguage(header: string | null | undefined): string[] {
  const ranked = (header ?? "").split(",").flatMap((part, index) => {
    const [tag = "", ...params] = part.trim().split(";");
    if (!tag || tag === "*") return [];
    const q = Number(params.find(p => p.trim().startsWith("q="))?.trim().slice(2) ?? 1);
    return Number.isFinite(q) && q > 0 ? [{ base: baseOf(tag), q, index }] : [];
  });
  ranked.sort((a, b) => b.q - a.q || a.index - b.index);
  return [...new Set(ranked.map(r => r.base))];
}

/** Country of the first signal that names a country in the table: host header, then time zone, then a language region such as es-CL. */
export function detectCountry(signals: VisitorSignals, countries: readonly DetectionCountry[]): string | undefined {
  const known = (code: string | undefined) => countries.find(c => c.code === code)?.code;
  const fromHeader = known(signals.headerCountry?.toUpperCase());
  if (fromHeader) return fromHeader;
  const zone = signals.timeZone;
  const fromZone = zone ? countries.find(c => c.time_zone === zone)?.code : undefined;
  if (fromZone) return fromZone;
  for (const tag of signals.languages ?? []) {
    const region = tag.split(/[-_]/)[1]?.toUpperCase();
    const fromRegion = known(region && /^[A-Z]{2}$/.test(region) ? region : undefined);
    if (fromRegion) return fromRegion;
  }
  return undefined;
}

/**
 * First language for a visitor with no saved choice: the first preferred language the country offers,
 * else the country's default, else (no country known) the first preferred language the app has, else English.
 */
export function pickLanguage(languages: readonly string[], country: DetectionCountry | undefined): AppLang {
  const preferred = languages.map(baseOf);
  if (country) {
    const offered = preferred.find(code => country.languages.includes(code) && appLang(code));
    return appLang(offered) ?? appLang(country.default_language) ?? "en";
  }
  return appLang(preferred.find(code => appLang(code))) ?? "en";
}

export type VisitorGuess = { country?: string; language: AppLang };

/** Country and first language for a visitor from whatever signals are available. */
export function resolveVisitor(signals: VisitorSignals, countries: readonly DetectionCountry[]): VisitorGuess {
  const country = detectCountry(signals, countries);
  return { country, language: pickLanguage(signals.languages ?? [], countries.find(c => c.code === country)) };
}
