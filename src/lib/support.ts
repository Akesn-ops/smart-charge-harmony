/**
 * Support contact. Change this one value to switch the WhatsApp number used everywhere in the app.
 * International format, digits only (no +, spaces or dashes). PLACEHOLDER — replace before launch.
 */
export const SUPPORT_WHATSAPP_NUMBER = "96100000000";

export function whatsappUrl(text?: string) {
  const q = text ? `?text=${encodeURIComponent(text)}` : "";
  return `https://wa.me/${SUPPORT_WHATSAPP_NUMBER}${q}`;
}
