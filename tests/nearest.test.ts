import { describe, expect, it } from "vitest";
import { distanceKm, nearestFirst } from "@/lib/nearest";

describe("nearest chargers", () => {
  it("measures Santiago to Valparaíso at about 100 km", () => {
    const km = distanceKm([-33.44, -70.65], [-33.05, -71.61]);
    expect(km).toBeGreaterThan(95);
    expect(km).toBeLessThan(105);
  });
  it("sorts nearest first, accepting coordinates as strings", () => {
    const list = [{ id: "valpo", latitude: "-33.05", longitude: "-71.61" }, { id: "providencia", latitude: -33.43, longitude: -70.62 }];
    expect(nearestFirst(list, [-33.44, -70.65]).map((c) => c.id)).toEqual(["providencia", "valpo"]);
  });
});
