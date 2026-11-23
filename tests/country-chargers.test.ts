import { describe, expect, it } from "vitest";
import { chargersInCountry } from "@/lib/country-chargers";

const chargers = [
  { id: "lb-demo", country: "LB" },
  { id: "cl-1", country: "CL" },
  { id: "lb-2", country: "LB" },
];

describe("chargersInCountry", () => {
  it("keeps only the account country's chargers", () => {
    expect(chargersInCountry(chargers, "CL").map((c) => c.id)).toEqual(["cl-1"]);
    expect(chargersInCountry(chargers, "LB").map((c) => c.id)).toEqual(["lb-demo", "lb-2"]);
  });
  it("returns nothing for a country without chargers", () => {
    expect(chargersInCountry(chargers, "MA")).toEqual([]);
  });
  it("keeps everything while the country is unknown", () => {
    expect(chargersInCountry(chargers, undefined)).toHaveLength(3);
  });
});
