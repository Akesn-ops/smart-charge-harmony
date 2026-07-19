import es from "./locales/es.json";
import en from "./locales/en.json";
import ar from "./locales/ar.json";

import i18n from "i18next";
import { initReactI18next } from "react-i18next";

export const RTL_LANGS = ["ar"];
export function isRTL(lang: string) {
  return RTL_LANGS.includes(lang);
}

export function detectStoredLanguage(): string {
  if (typeof window === "undefined") return "es";
  try {
    return localStorage.getItem("chargelink.lang") || "es";
  } catch {
    return "es";
  }
}

const initialLang = detectStoredLanguage();

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources: {
      es: { translation: es },
      en: { translation: en },
      ar: { translation: ar },
    },
    lng: initialLang,
    fallbackLng: "es",
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
  });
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
  }
}

export default i18n;
