import { APP_NAME } from "@/lib/brand";

export const LANGS = ["en", "fr", "ar", "es"] as const;
export type PageLang = (typeof LANGS)[number];
export const parsePageLang = (value: unknown): PageLang | undefined => LANGS.find(code => code === value);

/** Address of one language variant of a public page. */
export const langUrl = (path: string, lang: PageLang) => `${SITE_URL}${path}?lang=${lang}`;

/** Public site origin used for absolute link-preview URLs, canonical links, robots and sitemap. */
export const SITE_URL = "https://wasla.akesn.com";

/** Brand colour used for the browser toolbar and installed-app chrome (matches --primary). */
export const THEME_COLOR = "#056168";

export const OG_IMAGE = `${SITE_URL}/og-image.png`;

type ShareMetaInput = {
  title: string;
  description: string;
  /** Path on SITE_URL, e.g. "/legal". */
  path: string;
  type?: "website" | "article";
  /** Language asked for by ?lang=; makes the canonical link point at that variant. */
  lang?: PageLang;
  /** Absolute share image URL; defaults to the site-wide card. */
  image?: string;
};

/** Open Graph + Twitter tags for a public page; never pass signed-in or host data in here. */
export function shareMeta({ title, description, path, type = "website", lang, image = OG_IMAGE }: ShareMetaInput) {
  const url = lang ? langUrl(path, lang) : `${SITE_URL}${path}`;
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:site_name", content: APP_NAME },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: type },
      { property: "og:url", content: url },
      { property: "og:image", content: OG_IMAGE },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: APP_NAME },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: OG_IMAGE },
    ],
    links: [
      { rel: "canonical", href: url },
      ...LANGS.map(code => ({ rel: "alternate", hrefLang: code, href: langUrl(path, code) })),
      { rel: "alternate", hrefLang: "x-default", href: `${SITE_URL}${path}` },
    ],
  };
}
