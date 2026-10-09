import { settingsFor } from "./country";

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
