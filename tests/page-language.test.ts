import { describe, expect, it } from "vitest";
import { requestedLanguage } from "@/lib/page-language";

describe("requestedLanguage", () => {
  it("reads ?lang= from the parsed search", () => {
    expect(requestedLanguage({ lang: "en" })).toBe("en");
    expect(requestedLanguage({ lang: "fr" })).toBe("fr");
    expect(requestedLanguage({ lang: "ar" })).toBe("ar");
  });
  it("falls back to the raw query string", () => {
    expect(requestedLanguage({}, "?lang=fr")).toBe("fr");
    expect(requestedLanguage(undefined, "lang=en&x=1")).toBe("en");
  });
  it("ignores unknown or missing languages", () => {
    expect(requestedLanguage({ lang: "de" })).toBeUndefined();
    expect(requestedLanguage({}, "?lang=xx")).toBeUndefined();
    expect(requestedLanguage({})).toBeUndefined();
    expect(requestedLanguage(undefined, "")).toBeUndefined();
  });
});
