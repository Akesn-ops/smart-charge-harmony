// Browser storage that holds anything about a person is kept per account and removed on sign out.
// Device settings (language, theme, dismissed banners, country suggestion) stay shared on purpose.
export const LEGACY_TRIP_KEY = "chargelink.lastTrip.v2";
const HOURS_KEY = "chargelink.hours-confirmed";

export const lastTripKey = (userId: string) => `wasla.lastTrip.${userId}`;

export function clearLegacyAccountStorage() {
  try { localStorage.removeItem(LEGACY_TRIP_KEY); } catch { /* storage blocked */ }
}

export function clearAccountStorage(userId: string | null) {
  try {
    if (userId) localStorage.removeItem(lastTripKey(userId));
    localStorage.removeItem(HOURS_KEY);
  } catch { /* storage blocked */ }
}
