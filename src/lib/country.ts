/**
 * Country settings, keyed by ISO country code.
 * This deployment serves Lebanon only. To add a country, add one entry to COUNTRIES;
 * screens read settings through the helpers below and need no change.
 */

export type AppLanguage = "ar" | "en" | "fr";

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
  defaultLanguage: AppLanguage;
  languages: AppLanguage[];
  /** Platform commission per settled session (0.10 = 10%). Raise it to bring the fee back. */
  platformFeeRate: number;
  /** Typical local reference price per kWh, in the primary currency (AI price hints). */
  avgPricePerKwh: number;
  /** TEMPORARY (pilot): payment method codes hosts may say they accept. */
  paymentMethods: string[];
};

export const COUNTRIES: Record<string, CountrySettings> = {
  LB: {
    code: "LB",
    name: "Lebanon",
    currency: "USD",
    secondaryCurrency: { code: "LBP", ratePerPrimary: 89_500 },
    mapCenter: [33.8938, 35.5018],
    mapZoom: 12,
    bbox: [35.1, 33.05, 36.63, 34.7],
    cities: [
      { name: "Beirut", coords: [33.8938, 35.5018] },
      { name: "Tripoli", coords: [34.4367, 35.8497] },
      { name: "Sidon", coords: [33.5571, 35.3729] },
      { name: "Jounieh", coords: [33.9808, 35.6178] },
      { name: "Byblos (Jbeil)", coords: [34.123, 35.6519] },
      { name: "Batroun", coords: [34.2553, 35.6581] },
      { name: "Zahle", coords: [33.8463, 35.902] },
      { name: "Chtoura", coords: [33.8189, 35.8517] },
      { name: "Baalbek", coords: [34.0047, 36.211] },
      { name: "Tyre (Sour)", coords: [33.2705, 35.2038] },
      { name: "Nabatieh", coords: [33.3772, 35.4836] },
      { name: "Aley", coords: [33.8106, 35.5972] },
      { name: "Halba", coords: [34.5428, 36.0797] },
      { name: "Bint Jbeil", coords: [33.1208, 35.4331] },
    ],
    defaultLanguage: "ar",
    languages: ["ar", "en", "fr"],
    platformFeeRate: 0,
    avgPricePerKwh: 0.45,
    paymentMethods: ["cash", "whish", "omt", "bank_transfer"],
  },
};

/** The country this deployment serves. */
export const DEFAULT_COUNTRY = "LB";

/** Settings for a row's country value; falls back to the deployment country. */
export function settingsFor(code?: string | null): CountrySettings {
  return COUNTRIES[(code ?? "").toUpperCase()] ?? COUNTRIES[DEFAULT_COUNTRY]!;
}

const HOME = settingsFor(DEFAULT_COUNTRY);

// Deployment-level shortcuts, so existing screens behave exactly as before.
export const COUNTRY_CODE = HOME.code;
export const COUNTRY_NAME = HOME.name;
export const MAP_CENTER: [number, number] = HOME.mapCenter;
export const MAP_ZOOM = HOME.mapZoom;
export const CITIES = HOME.cities;
export const CITY_COORDS: Record<string, [number, number]> = Object.fromEntries(CITIES.map((c) => [c.name, c.coords]));
export const CURRENCY = HOME.currency;
export const LBP_PER_USD = HOME.secondaryCurrency?.ratePerPrimary ?? 0;
export const PLATFORM_FEE_RATE = HOME.platformFeeRate;
export const AVG_LOCAL_PRICE_PER_KWH = HOME.avgPricePerKwh;

/** Mapbox-style bbox string "minLng,minLat,maxLng,maxLat". */
export function bboxString(code?: string | null) {
  return settingsFor(code).bbox.join(",");
}

/** True when a point is (within ~150 m of) a plain city-centre placeholder. */
export function isCityCentre(lat: number, lng: number, code?: string | null): boolean {
  return settingsFor(code).cities.some(({ coords: [a, b] }) => Math.abs(a - lat) < 0.0014 && Math.abs(b - lng) < 0.0016);
}

/** True when a point lies inside the country's bounding box. */
export function isInCountry(lat: number, lng: number, code?: string | null): boolean {
  const [minLng, minLat, maxLng, maxLat] = settingsFor(code).bbox;
  return lat >= minLat && lat <= maxLat && lng >= minLng && lng <= maxLng;
}
/** Kept for existing callers. */
export const isInLebanon = (lat: number, lng: number) => isInCountry(lat, lng, "LB");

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

/** Lebanon shortcut kept for existing screens; pass a row's country to follow it. */
export function formatLbp(amountUsd: number | string | null | undefined, code?: string | null) {
  return formatSecondary(amountUsd, code);
}

/** "$12.50 (≈ 1,118,750 LBP)" */
export function formatMoney(amount: number | string | null | undefined, currency = CURRENCY, code?: string | null) {
  if (currency !== "USD") return `${Number(amount ?? 0).toLocaleString("en-US")} ${currency}`;
  const sec = formatSecondary(amount, code);
  return sec ? `${formatUsd(amount)} (${sec})` : formatUsd(amount);
}
