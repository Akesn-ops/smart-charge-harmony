import es from "./locales/es.json";
import en from "./locales/en.json";
import ar from "./locales/ar.json";

import i18n from "i18next";
import { initReactI18next } from "react-i18next";

if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    resources: {
      es: { translation: es },
      en: { translation: en },
      ar: { translation: ar },
    },
    lng: "es",
    fallbackLng: "es",
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
  });
}

export const RTL_LANGS = ["ar"];
export function isRTL(lang: string) {
  return RTL_LANGS.includes(lang);
}

export function applyLanguage(lang: string) {
  if (typeof document === "undefined") return;
  void i18n.changeLanguage(lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = isRTL(lang) ? "rtl" : "ltr";
  try {
    localStorage.setItem("chargelink.lang", lang);
  } catch {
    /* noop */
  }
}

export function detectStoredLanguage(): string {
  if (typeof window === "undefined") return "es";
  try {
    return localStorage.getItem("chargelink.lang") || "es";
  } catch {
    return "es";
  }
}

export default i18n;
