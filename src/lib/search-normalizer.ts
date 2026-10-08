/** Shared, browser-safe Lebanese search spelling rules. Never changes stored names. */
export function normalizeSearch(text: string): string {
  const chat: Record<string, string> = { "3": "a", "7": "h", "2": "a", "5": "kh", "8": "gh", "9": "q" };
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
    .replace(/[237589]/g, (digit) => chat[digit] ?? digit)
    .replace(/ou/g, "u").replace(/ee/g, "i").replace(/y/g, "i")
    .replace(/ـ/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/\s+/g, " ");
}

const ALIASES = [
  ["Byblos", "Jbeil", "Jbail", "جبيل"],
  ["Beirut", "Beyrouth", "بيروت"],
  ["Sidon", "Saida", "صيدا"],
  ["Tyre", "Sour", "صور"],
  ["Tripoli", "Trablous", "طرابلس"],
  ["Zahle", "Zahlé", "زحلة"],
  ["Aley", "3aley", "عاليه"],
  ["Achrafieh", "Ashrafieh", "الأشرفية", "الاشرفيه", "اشرفيه"],
  ["Jounieh", "جونية"],
  ["airport", "matar", "مطار"],
] as const;

export function prepareSearch(text: string): { query: string; alias?: string } {
  let query = normalizeSearch(text);
  let alias: string | undefined;
  for (const group of ALIASES) {
    const canonical = normalizeSearch(group[0]);
    for (const spelling of group) {
      const variant = normalizeSearch(spelling);
      const needle = ` ${variant} `;
      if (!` ${query} `.includes(needle)) continue;
      const token = text.trim().split(/\s+/).find((part) => normalizeSearch(part) === variant);
      if (variant !== canonical || (token && token.toLowerCase() !== group[0].toLowerCase())) {
        // Preserve the sender's spelling, not the rewritten spelling, in the note.
        alias ??= token ?? spelling;
        query = ` ${query} `.replace(needle, ` ${canonical} `).trim();
      }
      break;
    }
  }
  return { query, alias };
}

const consonants = (text: string) => text.replace(/[aeiou]/g, "");

/** Provider queries preserve the typed street spelling and numbers; only known aliases change. */
export function mapboxSearchText(text: string): string {
  return text.trim().replace(/[^\s,;]+/gu, (token) => {
    const aliasKey = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    const group = ALIASES.find((names) => names.some((name) => aliasKey(name) === aliasKey(token)));
    return group && token.toLowerCase() !== group[0].toLowerCase() ? group[0] : token;
  });
}

/** Exact/substring matches outrank aliases, which outrank consonant fallbacks. */
export function matchSearch(query: string, fields: Array<string | null | undefined>): { score: number; alias?: string } | null {
  const plain = normalizeSearch(query);
  if (!plain) return null;
  const prepared = prepareSearch(query);
  let best: { score: number; alias?: string } | null = null;
  for (const field of fields) {
    if (!field) continue;
    const normalized = normalizeSearch(field);
    const canonical = prepareSearch(field).query;
    let match: { score: number; alias?: string } | null = null;
    if (normalized === plain) match = { score: 100 };
    else if (normalized.includes(plain)) match = { score: 90 };
    else if (canonical.includes(prepared.query)) match = { score: 80, alias: prepared.alias };
    else {
      const words = prepared.query.split(" ");
      const targets = canonical.split(" ");
      if (words.every((word) => targets.some((target) => target.includes(word) ||
        (/^[a-z]+$/.test(word) && consonants(word).length >= 3 && consonants(target).includes(consonants(word)))))) {
        match = { score: 50, alias: prepared.alias };
      }
    }
    if (match && (!best || match.score > best.score)) best = match;
  }
  return best;
}