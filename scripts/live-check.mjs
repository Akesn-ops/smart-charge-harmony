// Daily live-site check. Base URL is read from SITE_URL in src/lib/share-meta.ts.
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/lib/share-meta.ts", import.meta.url), "utf8");
const match = source.match(/export const SITE_URL\s*=\s*["']([^"']+)["']/);
if (!match) {
  console.error("Could not read SITE_URL from src/lib/share-meta.ts");
  process.exit(1);
}
const base = match[1].replace(/\/+$/, "");

const pages = ["/", "/solutions", "/support", "/legal", "/?lang=fr", "/?lang=ar"];
const errorTexts = ["Internal Server Error", "Something went wrong", "return type mismatch"];
const failures = [];

async function get(path) {
  const res = await fetch(base + path, { redirect: "follow" });
  const body = await res.text();
  if (res.status !== 200) failures.push(`${path}: HTTP ${res.status}`);
  return { res, body };
}

for (const path of pages) {
  try {
    const { body } = await get(path);
    for (const text of errorTexts) {
      if (body.includes(text)) failures.push(`${path}: page contains "${text}"`);
    }
  } catch (err) {
    failures.push(`${path}: ${err.message}`);
  }
}

try {
  const { body } = await get("/robots.txt");
  for (const dir of ["/app", "/host", "/admin"]) {
    if (!new RegExp(`^\\s*Disallow:\\s*${dir}\\s*$`, "mi").test(body)) {
      failures.push(`/robots.txt: no longer disallows ${dir}`);
    }
  }
} catch (err) {
  failures.push(`/robots.txt: ${err.message}`);
}

try {
  const { body } = await get("/sitemap.xml");
  const urls = (body.match(/<loc>/gi) ?? []).length;
  if (urls < 4) failures.push(`/sitemap.xml: only ${urls} URLs (need at least 4)`);
} catch (err) {
  failures.push(`/sitemap.xml: ${err.message}`);
}

try {
  await get("/manifest.webmanifest");
} catch (err) {
  failures.push(`/manifest.webmanifest: ${err.message}`);
}

if (failures.length) {
  console.error(`Live check failed for ${base}:\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
console.log(`Live check passed for ${base}`);
