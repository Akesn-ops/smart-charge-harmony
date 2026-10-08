/**
 * Support contact. Change this one value to switch the WhatsApp number used everywhere in the app.
 * International format, digits only (no +, spaces or dashes).
 */
export const SUPPORT_WHATSAPP_NUMBER = "96171790860";

export function whatsappUrl(text?: string) {
  const q = text ? `?text=${encodeURIComponent(text)}` : "";
  return `https://wa.me/${SUPPORT_WHATSAPP_NUMBER}${q}`;
}

/** "+961 71 790 860" — display form of the support number. */
export function supportPhoneDisplay() {
  const n = SUPPORT_WHATSAPP_NUMBER;
  return `+${n.slice(0, 3)} ${n.slice(3, 5)} ${n.slice(5, 8)} ${n.slice(8)}`;
}
