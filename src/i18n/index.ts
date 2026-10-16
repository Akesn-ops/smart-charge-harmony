import en from "./locales/en.json";
import ar from "./locales/ar.json";
import fr from "./locales/fr.json";
import es from "./locales/es.json";

import i18n from "i18next";
import { appName } from "@/lib/brand";
import { APP_LANGUAGES, type AppLang } from "@/lib/languages";
import { initReactI18next } from "react-i18next";

export const RTL_LANGS = ["ar"];
export function isRTL(lang: string) {
  return RTL_LANGS.includes(lang);
}

export const SUPPORTED_LANGS = APP_LANGUAGES;
export type { AppLang };
export const DEFAULT_LANG: AppLang = "ar";

/** The language the visitor picked on this device, if any. */
export function readStoredLanguage(): AppLang | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const stored = localStorage.getItem("chargelink.lang");
    return SUPPORTED_LANGS.find(code => code === stored);
  } catch {
    return undefined;
  }
}

// Match the Arabic server render; RootComponent restores stored language after hydration.
const initialLang = DEFAULT_LANG;

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources: {
      ar: { translation: ar },
      en: { translation: en },
      fr: { translation: fr },
      es: { translation: es },
    },
    lng: initialLang,
    fallbackLng: "en",
    // {{app}} in locale strings follows the current language (read on every t() call).
    interpolation: { escapeValue: false, defaultVariables: { get app() { return appName(i18n.language); } } },
    react: { useSuspense: false },
  });
}

/** Language requested by a public page address (?lang=), or undefined. */
export function parseLangParam(value: unknown): AppLang | undefined {
  return SUPPORTED_LANGS.find(code => code === value);
}

export function urlLanguage(): AppLang | undefined {
  if (typeof window === "undefined") return undefined;
  return parseLangParam(new URLSearchParams(window.location.search).get("lang"));
}

/** Shows a page in the language its address asks for, without saving a preference. */
export function applyPageLanguage(lang: string) {
  void i18n.changeLanguage(lang);
  if (typeof document !== "undefined") {
    document.documentElement.lang = lang;
    document.documentElement.dir = isRTL(lang) ? "rtl" : "ltr";
  }
}

export function applyLanguage(lang: string) {
  void i18n.changeLanguage(lang);
  if (typeof document !== "undefined") {
    document.documentElement.lang = lang;
    document.documentElement.dir = isRTL(lang) ? "rtl" : "ltr";
  }
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem("chargelink.lang", lang);
    } catch {
      /* noop */
    }
    // Lets the server render this language first on the next visit.
    document.cookie = `chargelink.lang=${lang}; path=/; max-age=31536000; SameSite=Lax`;
  }
}

export default i18n;

export { serviceLang, LANG_NAMES } from "@/lib/languages";
