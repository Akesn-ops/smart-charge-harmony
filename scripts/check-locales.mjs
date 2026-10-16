// Checks that en/fr/ar/es locale files have exactly the same keys, matching {{placeholders}},
// no empty values, and that every literal t("key") used in src exists.
// Run: node scripts/check-locales.mjs
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const LANGS = ["en", "fr", "ar", "es"];
const flat = (obj, prefix = "") =>
  Object.entries(obj).reduce((out, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === "object" && value !== null ? { ...out, ...flat(value, path) } : { ...out, [path]: value };
  }, {});
const locales = Object.fromEntries(LANGS.map((lang) => [lang, flat(JSON.parse(readFileSync(`src/i18n/locales/${lang}.json`, "utf8")))]));
const problems = [];

const allKeys = new Set(LANGS.flatMap((lang) => Object.keys(locales[lang])));
for (const key of allKeys) {
  const missing = LANGS.filter((lang) => !(key in locales[lang]));
  if (missing.length) problems.push(`missing in ${missing.join(", ")}: ${key}`);
  const present = LANGS.filter((lang) => key in locales[lang]);
  for (const lang of present) if (String(locales[lang][key]).trim() === "") problems.push(`empty in ${lang}: ${key}`);
  const vars = present.map((lang) => [...String(locales[lang][key]).matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]).sort().join(","));
  if (new Set(vars).size > 1) problems.push(`placeholders differ: ${key} (${present.map((l, i) => `${l}=[${vars[i]}]`).join(" ")})`);
}

const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (/\.(ts|tsx)$/.test(name)) files.push(path);
  }
};
walk("src");
for (const file of files) {
  const source = readFileSync(file, "utf8");
  for (const match of source.matchAll(/\bt\(\s*"([\w.]+)"/g)) {
    const key = match[1];
    const known = (lang) => key in locales[lang] || Object.keys(locales[lang]).some((k) => k.startsWith(`${key}_`));
    const missing = LANGS.filter((lang) => !known(lang));
    if (missing.length) problems.push(`${file}: t("${key}") missing in ${missing.join(", ")}`);
  }
}

console.log(`keys: ${LANGS.map((lang) => `${lang}=${Object.keys(locales[lang]).length}`).join(" ")}`);
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("locales OK: same keys, matching placeholders, no empty values, all literal t() keys present");
