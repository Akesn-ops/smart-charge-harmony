import { describe, expect, it } from "vitest";
import { countryFromHeaders, detectCountry, parseAcceptLanguage, pickLanguage, resolveVisitor } from "../src/lib/visitor-region";

const countries = [
  { code: "CL", languages: ["es", "en"], default_language: "es", time_zone: "America/Santiago" },
  { code: "LB", languages: ["ar", "en", "fr"], default_language: "ar", time_zone: "Asia/Beirut" },
  { code: "MA", languages: ["ar", "fr", "es", "en"], default_language: "ar", time_zone: "Africa/Casablanca" },
];

describe("country headers", () => {
  it("takes the first valid header and ignores unknown markers", () => {
    const headers: Record<string, string> = { "cf-ipcountry": "XX", "x-vercel-ip-country": "cl" };
    expect(countryFromHeaders(name => headers[name])).toEqual({ code: "CL", header: "x-vercel-ip-country" });
    expect(countryFromHeaders(() => "T1")).toBeUndefined();
    expect(countryFromHeaders(() => "Chile")).toBeUndefined();
  });
});

describe("Accept-Language", () => {
  it("orders by quality and keeps base codes once", () => {
    expect(parseAcceptLanguage("en;q=0.5, es-CL, es;q=0.9, *;q=0.1, fr;q=0")).toEqual(["es", "en"]);
    expect(parseAcceptLanguage(null)).toEqual([]);
  });
});

describe("country detection", () => {
  it("prefers header, then time zone, then language region, and only returns known countries", () => {
    expect(detectCountry({ headerCountry: "MA", timeZone: "Asia/Beirut" }, countries)).toBe("MA");
    expect(detectCountry({ headerCountry: "US", timeZone: "Asia/Beirut" }, countries)).toBe("LB");
    expect(detectCountry({ timeZone: "Europe/Paris", languages: ["fr-FR", "es-CL"] }, countries)).toBe("CL");
    expect(detectCountry({ languages: ["en-US"] }, countries)).toBeUndefined();
  });
});

describe("first language", () => {
  const cl = countries[0];
  const ma = countries[2];
  it("always opens in the country's language, ignoring the browser", () => {
    expect(pickLanguage(["en-US"], cl)).toBe("es");
    expect(pickLanguage(["en", "fr"], countries[1])).toBe("ar");
    expect(pickLanguage(["en"], { ...ma, default_language: "fr" })).toBe("fr");
  });
  it("falls back to the country default, and to English when no country is known", () => {
    expect(pickLanguage(["de", "it"], cl)).toBe("es");
    expect(pickLanguage(["fr-CA", "es"], undefined)).toBe("en");
    expect(pickLanguage(["de"], undefined)).toBe("en");
  });
  it("resolves both together", () => {
    expect(resolveVisitor({ headerCountry: "CL", languages: ["es-CL"] }, countries)).toEqual({ country: "CL", language: "es" });
    expect(resolveVisitor({ languages: [] }, countries)).toEqual({ country: undefined, language: "en" });
  });
});
