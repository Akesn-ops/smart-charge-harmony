import { describe, expect, it } from "vitest";
import { demoFilter, type PublicChargerScope } from "@/lib/public-chargers.server";

const scope = (demoHiddenIn: string[]): PublicChargerScope => ({ openCountries: ["aa", "bb"], demoHiddenIn, timeZones: {} });

describe("demoFilter", () => {
  it("returns null when no country hides demo chargers", () => {
    expect(demoFilter(scope([]))).toBeNull();
  });
  it("drops demo chargers only in hidden countries", () => {
    expect(demoFilter(scope(["aa"]))).toBe("is_demo.eq.false,country.not.in.(aa)");
    expect(demoFilter(scope(["aa", "bb"]))).toBe("is_demo.eq.false,country.not.in.(aa,bb)");
  });
});
