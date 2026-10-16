/** Languages the app is translated into. Which of them a country offers comes from countries.languages. */
export const APP_LANGUAGES = ["ar", "en", "fr", "es"] as const;
export type AppLang = (typeof APP_LANGUAGES)[number];

/** Language a server function or map service is asked to answer in; unknown languages fall back to English. */
export function serviceLang(language: string | undefined): AppLang {
  const code = (language ?? "").slice(0, 2);
  return APP_LANGUAGES.find(l => l === code) ?? "en";
}

/** Each language written in itself, for language pickers. */
export const NATIVE_NAMES: Record<AppLang, string> = { ar: "العربية", en: "English", fr: "Français", es: "Español" };

/** English names of the app languages, used in AI prompts. */
export const LANG_NAMES: Record<AppLang, string> = { ar: "Arabic", en: "English", fr: "French", es: "Spanish" };

/** Intl locale for a UI language; Arabic keeps Latin digits to match prices and kWh. */
export function intlLocale(lang?: string): string {
  return lang === "ar" ? "ar-u-nu-latn" : lang || "en";
}
