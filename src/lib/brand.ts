/** Displayed product identity. */
export const APP_NAME = "Wasla";
export const APP_NAME_AR = "وصلة";

/** Product name as written inside sentences of the given language (the logo always shows APP_NAME). */
export function appName(lang?: string): string {
  return lang === "ar" ? APP_NAME_AR : APP_NAME;
}
