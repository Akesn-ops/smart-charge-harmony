import { beforeEach, describe, expect, it } from "vitest";
import { captureAttribution, clearAttribution, readAttribution } from "@/lib/attribution";

const store = new Map<string, string>();
const setUrl = (search: string, pathname = "/") => {
  (globalThis as any).window = { location: { search, pathname } };
};

beforeEach(() => {
  store.clear();
  (globalThis as any).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
});

describe("attribution first touch", () => {
  it("stores utm values and the landing path", () => {
    setUrl("?utm_source=news&utm_medium=email&utm_campaign=spring", "/solutions");
    captureAttribution();
    expect(readAttribution()).toMatchObject({ utm_source: "news", utm_medium: "email", utm_campaign: "spring", ref_code: null, landing_path: "/solutions" });
  });
  it("never replaces a stored first touch", () => {
    setUrl("?utm_source=first");
    captureAttribution();
    setUrl("?utm_source=second");
    captureAttribution();
    expect(readAttribution()?.utm_source).toBe("first");
  });
  it("stores nothing when the URL has no campaign data", () => {
    setUrl("?foo=bar");
    captureAttribution();
    expect(readAttribution()).toBeNull();
  });
  it("accepts only well-formed referral codes", () => {
    setUrl("?ref=ABC123xy");
    captureAttribution();
    expect(readAttribution()?.ref_code).toBe("abc123xy");
    clearAttribution();
    setUrl("?ref=bad code!");
    captureAttribution();
    expect(readAttribution()).toBeNull();
  });
  it("discards a corrupt stored value", () => {
    store.set("signup-attribution:v1", JSON.stringify({ first_seen_at: "nope" }));
    expect(readAttribution()).toBeNull();
    expect(store.size).toBe(0);
  });
});
