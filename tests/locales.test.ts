import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("locale parity", () => {
  it("en, fr and ar have identical keys and every t() key exists", () => {
    const out = execFileSync("node", ["scripts/check-locales.mjs"], { encoding: "utf8" });
    expect(out).toContain("locales OK");
  });
});
