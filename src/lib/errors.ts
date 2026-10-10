import type { TFunction } from "i18next";
import i18n from "@/i18n";

// Server functions throw short English messages or raw database errors. Map the ones
// people can act on to translated copy and hide the rest behind a friendly fallback.
const KNOWN: [RegExp, string][] = [
  [/failed to fetch|networkerror|network request failed|load failed|err_internet|offline/i, "errors.network"],
  [/charger_no_power/i, "power.booking_blocked"],
  [/charger_closed/i, "hours.booking_closed"],
  [/invalid_hours/i, "hours.invalid"],
  [/end time must be after start time/i, "reservation.end_after_start"],
  [/account_busy/i, "errors.account_busy"],
  [/charger_is_demo|example charger/i, "demo_charger.cannot_book"],
  [/rate_limited|rate limit|too many requests/i, "errors.rate_limited"],
  [/invalid login credentials/i, "errors.invalid_credentials"],
  [/already registered|already been registered/i, "errors.already_registered"],
  [/password should be|weak password|password is too short/i, "errors.weak_password"],
  [/email not confirmed/i, "errors.email_unconfirmed"],
  [/route_failed/i, "errors.route_failed"],
  [/overlaps/i, "errors.conflict"],
  [/upload a photo|invalid photo/i, "errors.photo_required"],
  [/outside your country|inside an open country|do not cover yet|inside your country/i, "errors.outside_country"],
  [/qr code does not match/i, "errors.qr_mismatch"],
  [/not authori[sz]ed|only the |permission denied|row-level security|jwt|unauthori[sz]ed/i, "errors.not_authorized"],
  [/not found/i, "errors.not_found"],
  [/is not pending|must be confirmed|cannot be rejected|already settled|no longer waiting|request is closed|stop the session/i, "errors.state_changed"],
];

// Raw database or framework text is never shown to people.
const TECHNICAL = /violates|constraint|relation |column |syntax|duplicate key|pgrst|postgres|supabase|undefined|null|typeerror|referenceerror|unexpected token|json|status code|internal|\b5\d\d\b/i;

export function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "";
}

export function friendlyError(error: unknown, t: TFunction): string {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return t("errors.network");
  const message = errorText(error);
  const known = KNOWN.find(([pattern]) => pattern.test(message));
  if (known) return t(known[1]);
  // Readable English validation messages are kept for English; other languages get the translated fallback.
  const language = i18n.language ?? "";
  if (message && language.startsWith("en") && !TECHNICAL.test(message) && message.length <= 200 && /\s/.test(message)) return message;
  return t("errors.generic");
}
