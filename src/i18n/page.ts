import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { appName } from "@/lib/brand";
import type { PageLang } from "@/lib/share-meta";

/**
 * Translator for a public page. When the address names a language (?lang=) the text is translated into it
 * directly, so the server-rendered HTML matches the page's hreflang link no matter what the shared i18n
 * instance currently holds. Without ?lang= it is the normal translator.
 */
export function usePageTranslation(lang: PageLang | undefined) {
  const { t, i18n } = useTranslation();
  const pageT = useMemo(() => {
    if (!lang) return t;
    const fixed = i18n.getFixedT(lang);
    return ((key: string, options?: Record<string, unknown>) => fixed(key, { app: appName(lang), ...options })) as typeof t;
  }, [lang, t, i18n]);
  return { t: pageT, i18n };
}
