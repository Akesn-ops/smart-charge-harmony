import { SITE_URL } from "@/lib/share-meta";

/** Personal invite link: the public home page carrying the user's share code. */
export function inviteUrl(code: string) {
  return `${SITE_URL}/?ref=${encodeURIComponent(code)}`;
}

/** Public charger preview link carrying the host's share code. */
export function chargerShareUrl(chargerId: string, code: string) {
  return `${SITE_URL}/chargers/${encodeURIComponent(chargerId)}?ref=${encodeURIComponent(code)}`;
}

/** WhatsApp share link that lets the sender pick the chat; the text should already contain the URL. */
export function whatsappShareUrl(text: string) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
