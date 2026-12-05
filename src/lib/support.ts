import { settingsFor } from "./country";
import { APP_NAME } from "./brand";

/** Fallback only, for countries without their own support email (countries.support_email). */
export const SUPPORT_EMAIL = "ahmad.homaidan@akesn.com";

/** The support inbox of the user's country (each region has its own team), else the fallback. */
export function supportEmail() {
  if (typeof window === "undefined") return SUPPORT_EMAIL;
  try { return settingsFor().supportEmail || SUPPORT_EMAIL; } catch { return SUPPORT_EMAIL; }
}

export function supportEmailUrl(subject: string = `${APP_NAME} help`) {
  return `mailto:${supportEmail()}?subject=${encodeURIComponent(subject)}`;
}

function supportNumber() {
  if (typeof window === "undefined") return "";
  try { return settingsFor().supportWhatsapp; } catch { return ""; }
}

export function whatsappUrl(text?: string) {
  const q = text ? `?text=${encodeURIComponent(text)}` : "";
  const number = supportNumber();
  return number ? `https://wa.me/${number}${q}` : "/support";
}

/** "+961 71 790 860" — display form of the support number. */
export function supportPhoneDisplay() {
  const n = supportNumber();
  return n ? `+${n}` : "";
}
