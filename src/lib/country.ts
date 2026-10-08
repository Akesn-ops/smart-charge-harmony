/**
 * Country configuration — this deployment serves Lebanon only.
 * Change these values (and nothing else) to re-target the app.
 */

export const COUNTRY_CODE = "LB" as const;
export const COUNTRY_NAME = "Lebanon";

/** Default map center (Beirut) and zoom. */
export const MAP_CENTER: [number, number] = [33.8938, 35.5018];
export const MAP_ZOOM = 12;

/** Cities available when publishing a charger. */
export const CITIES: { name: string; coords: [number, number] }[] = [
  { name: "Beirut", coords: [33.8938, 35.5018] },
  { name: "Tripoli", coords: [34.4367, 35.8497] },
  { name: "Sidon", coords: [33.5571, 35.3729] },
  { name: "Jounieh", coords: [33.9808, 35.6178] },
  { name: "Byblos (Jbeil)", coords: [34.1230, 35.6519] },
  { name: "Batroun", coords: [34.2553, 35.6581] },
  { name: "Zahle", coords: [33.8463, 35.9020] },
  { name: "Chtoura", coords: [33.8189, 35.8517] },
  { name: "Baalbek", coords: [34.0047, 36.2110] },
  { name: "Tyre (Sour)", coords: [33.2705, 35.2038] },
  { name: "Nabatieh", coords: [33.3772, 35.4836] },
  { name: "Aley", coords: [33.8106, 35.5972] },
  { name: "Halba", coords: [34.5428, 36.0797] },
  { name: "Bint Jbeil", coords: [33.1208, 35.4331] },
];

export const CITY_COORDS: Record<string, [number, number]> = Object.fromEntries(
  CITIES.map((c) => [c.name, c.coords]),
);

/** True when a point is (within ~150 m of) a plain city-centre placeholder. */
export function isCityCentre(lat: number, lng: number): boolean {
  return CITIES.some(({ coords: [a, b] }) => Math.abs(a - lat) < 0.0014 && Math.abs(b - lng) < 0.0016);
}

/** Rough Lebanon bounds for validating charger positions. */
export function isInLebanon(lat: number, lng: number): boolean {
  return lat >= 33.05 && lat <= 34.7 && lng >= 35.1 && lng <= 36.63;
}

/** Primary currency. */
export const CURRENCY = "USD";

/** Indicative market rate, kept in one place so it is easy to update. */
export const LBP_PER_USD = 89_500;

/**
 * Platform commission taken from each settled session (0.10 = 10%).
 * Pilot: 0 — hosts keep the full amount. Raise this number to bring the fee back.
 */
export const PLATFORM_FEE_RATE = 0;

/** Allowed host meter reading per session, in kWh. */
export const METER_KWH_MIN = 0.01;
export const METER_KWH_MAX = 200;

/** Typical local reference price per kWh in USD (used for AI price hints). */
export const AVG_LOCAL_PRICE_PER_KWH = 0.45;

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

/** "≈ 1,118,750 LBP" — indicative conversion. */
export function formatLbp(amountUsd: number | string | null | undefined) {
  const n = Number(amountUsd ?? 0) * LBP_PER_USD;
  return `≈ ${Math.round(n).toLocaleString("en-US")} LBP`;
}

/** "$12.50 (≈ 1,118,750 LBP)" */
export function formatMoney(amount: number | string | null | undefined, currency = CURRENCY) {
  if (currency !== "USD") return `${Number(amount ?? 0).toLocaleString("en-US")} ${currency}`;
  return `${formatUsd(amount)} (${formatLbp(amount)})`;
}
