import { describe, expect, it } from "vitest";
import { priceStep } from "../src/lib/price-step";

describe("priceStep", () => {
  it("uses whole pesos for CLP and cents for USD", () => {
    expect(priceStep("CLP")).toBe(1);
    expect(priceStep("USD")).toBe(0.01);
  });
  it("falls back to cents for an unknown code", () => {
    expect(priceStep("??")).toBe(0.01);
  });
});
