/** Calendar date (YYYY-MM-DD) of an instant in a time zone; falls back to the browser zone. */
export function localDate(value: string | number | Date, timeZone?: string) {
  const date = new Date(value);
  const options: Intl.DateTimeFormatOptions = { year: "numeric", month: "2-digit", day: "2-digit" };
  try {
    return new Intl.DateTimeFormat("en-CA", { ...options, timeZone }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-CA", options).format(date);
  }
}

/** True when the power report was made on today's date in the charger's country time zone. */
export function powerSetToday(reportedAt: string | undefined, timeZone?: string, now = Date.now()) {
  if (!reportedAt || !Number.isFinite(Date.parse(reportedAt))) return false;
  return localDate(reportedAt, timeZone) === localDate(now, timeZone);
}

// "Open 24 hours" is stored as no hours rows, so the host's confirmation is a browser-only marker
// for their own checklist; it never changes what drivers see.
const HOURS_KEY = "chargelink.hours-confirmed";

function readConfirmed(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(HOURS_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

export function hoursConfirmed(chargerId: string) {
  return readConfirmed().includes(chargerId);
}

export function markHoursConfirmed(chargerId: string) {
  if (typeof window === "undefined") return;
  try {
    const list = readConfirmed();
    if (!list.includes(chargerId)) localStorage.setItem(HOURS_KEY, JSON.stringify([...list, chargerId].slice(-200)));
    window.dispatchEvent(new Event(HOURS_KEY));
  } catch {
    /* storage unavailable: the step stays as a confirm link */
  }
}

export const HOURS_CONFIRMED_EVENT = HOURS_KEY;

/** Display form of a stored WhatsApp number (digits with country code). */
export function whatsappDisplay(digits: string) {
  return digits ? `+${digits}` : "";
}
