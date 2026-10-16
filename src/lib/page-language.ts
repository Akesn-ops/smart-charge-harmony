import { parsePageLang, type PageLang } from "@/lib/share-meta";

/**
 * Language a public page address asks for (?lang=en|fr|ar|es), or undefined.
 * Accepts the parsed search object or the raw query string, so the server and the browser agree.
 * Reading it never saves a preference.
 */
export function requestedLanguage(search: unknown, searchStr?: unknown): PageLang | undefined {
  if (search && typeof search === "object") {
    const fromObject = parsePageLang((search as Record<string, unknown>)["lang"]);
    if (fromObject) return fromObject;
  }
  if (typeof searchStr === "string" && searchStr) {
    return parsePageLang(new URLSearchParams(searchStr).get("lang"));
  }
  return undefined;
}
