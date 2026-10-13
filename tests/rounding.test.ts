import { describe, expect, it } from "vitest";
import { roundMoney } from "@/lib/country";

describe("roundMoney", () => {
  it("rounds to cents and removes float noise", () => {
    expect(roundMoney(0.7 * 0.55)).toBe(0.39);
    expect(roundMoney(1.005)).toBe(1.01);
    expect(roundMoney(12.344)).toBe(12.34);
  });
  it("rounds kWh x price the way settlement does", () => {
    expect(roundMoney(7.5 * 0.33)).toBe(2.48);
    expect(roundMoney(10 * 0.25)).toBe(2.5);
  });
  it("accepts strings and treats empty values as zero", () => {
    expect(roundMoney("3.456")).toBe(3.46);
    expect(roundMoney(null)).toBe(0);
    expect(roundMoney(undefined)).toBe(0);
  });
});
