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
 * else the country's default. With no country known it is always English, so a language such as Spanish
 * only appears where a country offers it.
 */
export function pickLanguage(languages: readonly string[], country: DetectionCountry | undefined): AppLang {
  // The country's designated language always wins over browser language (Chile → es, Lebanon → ar, Morocco → fr).
  if (country) return appLang(country.default_language) ?? appLang(languages.map(baseOf).find(code => country.languages.includes(code))) ?? "en";
  return "en";
}

/** Language a page opens in before the visitor acts: the address (?lang=), then their saved choice, then the suggestion. */
export function effectiveLanguage(hints: { requested?: AppLang; saved?: AppLang; language: AppLang }): AppLang {
  return hints.requested ?? hints.saved ?? hints.language;
}

export type VisitorGuess = { country?: string; language: AppLang };

/**
 * Country preselected on "Confirm your country": a confirmed open account country stays;
 * otherwise the detected country when it is open; otherwise the account's stored country.
 */
export function suggestedCountry(input: {
  accountCountry: string;
  confirmed: boolean;
  detectedCountry?: string;
  countries: readonly { code: string; is_open: boolean }[];
}): string {
  const isOpen = (code?: string) => !!code && input.countries.some(c => c.code === code && c.is_open);
  if (input.confirmed && isOpen(input.accountCountry)) return input.accountCountry;
  if (isOpen(input.detectedCountry)) return input.detectedCountry!;
  return input.accountCountry;
}

/** Country and first language for a visitor from whatever signals are available. */
export function resolveVisitor(signals: VisitorSignals, countries: readonly DetectionCountry[]): VisitorGuess {
  const country = detectCountry(signals, countries);
  return { country, language: pickLanguage(signals.languages ?? [], countries.find(c => c.code === country)) };
}
