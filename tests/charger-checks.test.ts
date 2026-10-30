import { describe, expect, it } from "vitest";
import { plugPowerWarning } from "@/lib/charger-checks";

describe("plugPowerWarning", () => {
  it("accepts usual values", () => {
    expect(plugPowerWarning("type2", 22)).toBeNull();
    expect(plugPowerWarning("type2", 7.4)).toBeNull();
    expect(plugPowerWarning("ccs", 60)).toBeNull();
    expect(plugPowerWarning("schuko", 2.3)).toBeNull();
  });
  it("flags a wall plug or AC plug with fast-charger power", () => {
    expect(plugPowerWarning("schuko", 7)).toBe("too_high");
    expect(plugPowerWarning("type2", 60)).toBe("too_high");
  });
  it("flags a DC plug with home-charger power", () => {
    expect(plugPowerWarning("ccs", 11)).toBe("too_low");
    expect(plugPowerWarning("chademo", 7)).toBe("too_low");
  });
  it("leaves empty input to the required-field check", () => {
    expect(plugPowerWarning("type2", 0)).toBeNull();
    expect(plugPowerWarning("type2", Number.NaN)).toBeNull();
  });
});
