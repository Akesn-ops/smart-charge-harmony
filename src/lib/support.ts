import { settingsFor } from "./country";
import { APP_NAME } from "./brand";

/** Temporary: Ahmad's own address until support@ is created at launch. Change only here. */
export const SUPPORT_EMAIL = "ahmad.homaidan@akesn.com";

export function supportEmailUrl(subject: string = `${APP_NAME} help`) {
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}`;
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
