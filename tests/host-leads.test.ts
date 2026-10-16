import { describe, expect, it } from "vitest";
import { csvCell, HostLeadInput, normalisePhone, toCsv } from "../src/lib/host-leads";

const valid = { name: "Rami K", phone: "+961 71-790-860", country: "LB", has_charger: false, consent: true };

describe("host lead input", () => {
  it("normalises the phone to what the table accepts", () => {
    expect(normalisePhone("+961 (71) 790.860")).toBe("+96171790860");
    expect(HostLeadInput.parse(valid).phone).toBe("+96171790860");
  });
  it("requires consent, a valid phone and a country code", () => {
    expect(HostLeadInput.safeParse({ ...valid, consent: false }).success).toBe(false);
    expect(HostLeadInput.safeParse({ ...valid, phone: "12" }).success).toBe(false);
    expect(HostLeadInput.safeParse({ ...valid, country: "lb" }).success).toBe(false);
  });
  it("treats empty optional fields as missing and needs both pin coordinates", () => {
    const parsed = HostLeadInput.parse({ ...valid, email: "", message: " ", place_note: "" });
    expect(parsed.email).toBeUndefined();
    expect(parsed.message).toBeUndefined();
    expect(HostLeadInput.safeParse({ ...valid, latitude: 33.8 }).success).toBe(false);
    expect(HostLeadInput.safeParse({ ...valid, latitude: 33.8, longitude: 35.5 }).success).toBe(true);
  });
  it("keeps the table length limits", () => {
    expect(HostLeadInput.safeParse({ ...valid, message: "x".repeat(1001) }).success).toBe(false);
    expect(HostLeadInput.safeParse({ ...valid, name: "x" }).success).toBe(false);
  });
});

describe("csv export", () => {
  it("quotes cells and neutralises formulas", () => {
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(csvCell("=HYPERLINK()")).toBe("'=HYPERLINK()");
    expect(csvCell(null)).toBe("");
    expect(toCsv([{ a: 1, b: "x" }], ["a", "b"])).toBe("a,b\r\n1,x");
  });
});
