import { describe, expect, it } from "vitest";
import { lastWorkedAge } from "@/lib/last-worked";

const now = Date.parse("2026-10-30T12:00:00Z");
describe("lastWorkedAge", () => {
  it("rounds to minutes, hours and days", () => {
    expect(lastWorkedAge("2026-10-30T11:20:00Z", now)).toEqual({ value: 40, unit: "minute" });
    expect(lastWorkedAge("2026-10-30T09:00:00Z", now)).toEqual({ value: 3, unit: "hour" });
    expect(lastWorkedAge("2026-10-27T12:00:00Z", now)).toEqual({ value: 3, unit: "day" });
  });
  it("hides missing, future and old answers", () => {
    expect(lastWorkedAge(undefined, now)).toBeNull();
    expect(lastWorkedAge("2026-10-30T13:00:00Z", now)).toBeNull();
    expect(lastWorkedAge("2026-10-01T12:00:00Z", now)).toBeNull();
  });
});
