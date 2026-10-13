import { describe, expect, it } from "vitest";
import { fitsHours, isOpenNow, openState, type ChargerHours } from "@/lib/opening-hours";

const tz = "UTC";
// 2030-01-07 is a Monday (weekday 1).
const at = (iso: string) => new Date(`${iso}Z`);
const weekdays = (opens: string, closes: string, days = [1, 2, 3, 4, 5]): ChargerHours => ({
  hours: days.map((weekday) => ({ weekday, opens, closes })),
  closures: [],
  time_zone: tz,
});

describe("fitsHours", () => {
  const h = weekdays("08:00", "18:00");
  it("accepts a booking inside opening hours", () => {
    expect(fitsHours(h, at("2030-01-07T09:00:00"), at("2030-01-07T10:00:00"))).toBe(true);
  });
  it("rejects a booking that runs late", () => {
    expect(fitsHours(h, at("2030-01-07T17:30:00"), at("2030-01-07T18:30:00"))).toBe(false);
  });
  it("rejects a booking on the wrong day", () => {
    expect(fitsHours(h, at("2030-01-12T09:00:00"), at("2030-01-12T10:00:00"))).toBe(false);
  });
  it("rejects a booking on a closed date", () => {
    expect(fitsHours({ ...h, closures: ["2030-01-07"] }, at("2030-01-07T09:00:00"), at("2030-01-07T10:00:00"))).toBe(false);
  });
  it("treats no hours as open 24 hours", () => {
    const open: ChargerHours = { hours: [], closures: [], time_zone: tz };
    expect(fitsHours(open, at("2030-01-07T02:00:00"), at("2030-01-07T05:00:00"))).toBe(true);
  });
  it("lets a 24-hour charger be blocked by a closed date", () => {
    const open: ChargerHours = { hours: [], closures: ["2030-01-08"], time_zone: tz };
    expect(fitsHours(open, at("2030-01-07T23:00:00"), at("2030-01-08T01:00:00"))).toBe(false);
  });
  it("rejects an end before the start", () => {
    expect(fitsHours(h, at("2030-01-07T10:00:00"), at("2030-01-07T09:00:00"))).toBe(false);
  });
  it("treats a 00:00 close as midnight", () => {
    const late = weekdays("08:00", "00:00");
    expect(fitsHours(late, at("2030-01-07T22:00:00"), at("2030-01-08T00:00:00"))).toBe(true);
    expect(fitsHours(late, at("2030-01-07T22:00:00"), at("2030-01-08T00:30:00"))).toBe(false);
  });
});

describe("openState / isOpenNow", () => {
  const h = weekdays("08:00", "18:00");
  it("is open during hours and reports the closing time", () => {
    expect(openState(h, at("2030-01-07T09:00:00"))).toEqual({ kind: "open", closes: "18:00" });
  });
  it("is closed after hours and reports the next opening", () => {
    expect(openState(h, at("2030-01-07T19:00:00"))).toMatchObject({ kind: "closed", opens: "08:00", weekday: 2 });
  });
  it("is always open without hours", () => {
    expect(openState({ hours: [], closures: [], time_zone: tz }, at("2030-01-07T03:00:00"))).toEqual({ kind: "always" });
  });
  it("is closed on a closed date even without hours", () => {
    expect(isOpenNow({ hours: [], closures: ["2030-01-07"], time_zone: tz }, at("2030-01-07T12:00:00"))).toBe(false);
  });
  it("is open when a charger has no hours data at all", () => {
    expect(isOpenNow(undefined)).toBe(true);
  });
});
