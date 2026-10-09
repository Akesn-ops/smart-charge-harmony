import type { CountryRecord } from "./country-schema";

export type AppLanguage = "ar" | "en" | "fr" | "es";
export type CountrySettings = {
  code: string; name: string; names: Record<string, string>; isOpen: boolean; walletEnabled: boolean;
  currency: string; secondaryCurrency?: { code: string; ratePerPrimary: number };
  mapCenter: [number, number]; mapZoom: number; bbox: [number, number, number, number];
  mapboxCountryFilter: string; supportWhatsapp: string;
  cities: { name: string; coords: [number, number] }[];
  defaultLanguage: AppLanguage; languages: AppLanguage[];
  platformFeeRate: number; avgPricePerKwh: number; paymentMethods: string[];
};
export function countrySettings(row: CountryRecord): CountrySettings {
  return { code: row.code, name: row.names.en ?? row.code, names: row.names, isOpen: row.is_open,
    currency: row.currency, secondaryCurrency: row.secondary_currency ?? undefined,
    mapCenter: row.map_center, mapZoom: row.map_zoom, bbox: row.search_bbox,
    mapboxCountryFilter: row.mapbox_country_filter, supportWhatsapp: row.support_whatsapp,
    cities: row.cities, defaultLanguage: row.default_language, languages: row.languages,
    platformFeeRate: row.platform_fee_rate, avgPricePerKwh: row.avg_price_per_kwh,
    walletEnabled: row.wallet_enabled, paymentMethods: [...row.payment_methods.filter(m => m !== "wallet"), ...(row.wallet_enabled ? ["wallet"] : [])] };
}
/** Existing accounts default to Lebanon, not a deployment region. */
export const DEFAULT_COUNTRY = "LB";
// Hydrated browser catalog only. Server callers load rows per request instead.
export let COUNTRIES: Record<string, CountrySettings> = {};
export let COUNTRY_CODE = DEFAULT_COUNTRY;
export let COUNTRY_NAME = "";
export let MAP_CENTER: [number, number] = [0, 0];
export let MAP_ZOOM = 1;
export let CITIES: CountrySettings["cities"] = [];
export let CITY_COORDS: Record<string, [number, number]> = {};
export let CURRENCY = "USD";
export let LBP_PER_USD = 0;
export let PLATFORM_FEE_RATE = 0;
export let AVG_LOCAL_PRICE_PER_KWH = 0;
export function installCountryCatalog(rows: CountryRecord[], code = DEFAULT_COUNTRY) {
  if (typeof window === "undefined") return;
  COUNTRIES = Object.fromEntries(rows.map(row => [row.code, countrySettings(row)]));
  const home = COUNTRIES[code];
  if (!home) throw new Error("Country settings unavailable");
  COUNTRY_CODE = home.code; COUNTRY_NAME = home.name; MAP_CENTER = home.mapCenter;
  MAP_ZOOM = home.mapZoom; CITIES = home.cities;
  CITY_COORDS = Object.fromEntries(CITIES.map(c => [c.name, c.coords]));
  CURRENCY = home.currency; LBP_PER_USD = home.secondaryCurrency?.ratePerPrimary ?? 0;
  PLATFORM_FEE_RATE = home.platformFeeRate; AVG_LOCAL_PRICE_PER_KWH = home.avgPricePerKwh;
}
export function settingsFor(code?: string | null): CountrySettings {
  const row = COUNTRIES[(code ?? COUNTRY_CODE).toUpperCase()];
  if (!row) throw new Error("Country settings unavailable");
  return row;
}
export function bboxString(code?: string | null) { return settingsFor(code).bbox.join(","); }
export function isCityCentre(lat: number, lng: number, code?: string | null): boolean {
  return settingsFor(code).cities.some(({ coords: [a, b] }) => Math.abs(a - lat) < 0.0014 && Math.abs(b - lng) < 0.0016);
}
export function withinCountry(lat: number, lng: number, country: CountrySettings): boolean {
  const [minLng, minLat, maxLng, maxLat] = country.bbox;
  return lat >= minLat && lat <= maxLat && lng >= minLng && lng <= maxLng;
}
export function isInCountry(lat: number, lng: number, code?: string | null): boolean {
  return withinCountry(lat, lng, settingsFor(code));
}
/** Allowed host meter reading per session, in kWh. */
export const METER_KWH_MIN = 0.01;
export const METER_KWH_MAX = 200;

/** Minimum wallet top-up request, in USD. */
export const MIN_TOP_UP = 5;
export const DEFAULT_TOP_UP = 25;

/** Round a money amount to 2 decimals (cents). Matches the database settlement. */
export function roundMoney(n: number | string | null | undefined) {
  const v = Number(n ?? 0);
  // toFixed first removes float noise (0.7*0.55 = 0.38499…), so half-cents round up like the database.
  return Math.round(Number((v * 100).toFixed(6))) / 100;
}

function trim(n: number) {
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** "$12.50" */
export function formatUsd(amount: number | string | null | undefined, currency = CURRENCY) {
  const n = Number(amount ?? 0);
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(roundMoney(n));
}

/** "≈ 1,118,750 LBP" — indicative conversion into the country's secondary currency ("" if none). */
export function formatSecondary(amount: number | string | null | undefined, code?: string | null) {
  const sec = COUNTRIES[(code ?? COUNTRY_CODE).toUpperCase()]?.secondaryCurrency;
  if (!sec) return "";
  return `≈ ${Math.round(Number(amount ?? 0) * sec.ratePerPrimary).toLocaleString("en-US")} ${sec.code}`;
}

/** Lebanon shortcut kept for existing screens; pass a row's country to follow it. */
export function formatLbp(amountUsd: number | string | null | undefined, code?: string | null) {
  return formatSecondary(amountUsd, code);
}

/** "$12.50 (≈ 1,118,750 LBP)" */
export function formatMoney(amount: number | string | null | undefined, currency = CURRENCY, code?: string | null) {
  if (currency !== "USD") return formatUsd(amount, currency);
  const sec = formatSecondary(amount, code);
  return sec ? `${formatUsd(amount, currency)} (${sec})` : formatUsd(amount, currency);
}
