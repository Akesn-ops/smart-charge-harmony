/**
 * Country settings, keyed by ISO country code.
 * This deployment serves Lebanon only. To add a country, add one entry to COUNTRIES;
 * screens read settings through the helpers below and need no change.
 */

export type CountrySettings = {
  code: string;
  name: string;
  /** Primary currency all prices and payments use. */
  currency: string;
  /** Optional local currency shown alongside, with an indicative rate (units per 1 primary). */
  secondaryCurrency?: { code: string; ratePerPrimary: number };
  /** Default map center [lat, lng] and zoom. */
  mapCenter: [number, number];
  mapZoom: number;
  /** Bounding box: [minLng, minLat, maxLng, maxLat]. */
  bbox: [number, number, number, number];
  cities: { name: string; coords: [number, number] }[];
  defaultLanguage: "ar" | "en" | "fr";
  languages: ("ar" | "en" | "fr")[];
  /** Platform commission per settled session (0.10 = 10%). Pilot: 0. */
  platformFeeRate: number;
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
export function formatUsd(amount: number | string | null | undefined) {
  const n = Number(amount ?? 0);
  return `$${trim(roundMoney(n))}`;
}

/** "≈ 1,118,750 LBP" — indicative conversion into the country's secondary currency ("" if none). */
export function formatSecondary(amount: number | string | null | undefined, code?: string | null) {
  const sec = settingsFor(code).secondaryCurrency;
  if (!sec) return "";
  return `≈ ${Math.round(Number(amount ?? 0) * sec.ratePerPrimary).toLocaleString("en-US")} ${sec.code}`;
}
/** Lebanon shortcut kept for existing screens. */
export function formatLbp(amountUsd: number | string | null | undefined, code?: string | null) {
  return formatSecondary(amountUsd, code);
}

/** "$12.50 (≈ 1,118,750 LBP)" */
export function formatMoney(amount: number | string | null | undefined, currency = CURRENCY, code?: string | null) {
  if (currency !== "USD") return `${Number(amount ?? 0).toLocaleString("en-US")} ${currency}`;
  const sec = formatSecondary(amount, code);
  return sec ? `${formatUsd(amount)} (${sec})` : formatUsd(amount);
}
