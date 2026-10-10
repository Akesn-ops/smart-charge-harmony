import i18n from "@/i18n";

// Dates follow the active UI language; Arabic keeps Latin digits to match prices and kWh.
function locale(lang = i18n.language) {
  return lang === "ar" ? "ar-u-nu-latn" : lang || "en";
}

export function formatDateTime(value: string | number | Date, lang?: string) {
  return new Intl.DateTimeFormat(locale(lang), { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export function formatDate(value: string | number | Date, lang?: string) {
  return new Intl.DateTimeFormat(locale(lang), { dateStyle: "long" }).format(new Date(value));
}
