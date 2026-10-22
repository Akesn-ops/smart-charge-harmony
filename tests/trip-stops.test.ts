import { describe, expect, it } from "vitest";
import { chooseStops, rangeKm, scoreChargers, type PlannerCharger } from "@/lib/trip";

const base = { durationMin: 120, batteryKwh: 60, consumptionKwhPer100km: 18 };
const fullRange = rangeKm(60, 100, 18); // ~283 km
const ch = (id: string, kmAlong: number, o: Partial<PlannerCharger> = {}): PlannerCharger => ({
  id, kmAlong, detourKm: 1, power_kw: 50, price_per_kwh: 0.3, score: 0.5, ...o,
});
const open = () => true;

describe("chooseStops", () => {
  it("suggests nothing when the trip is easily done", () => {
    const r = chooseStops({ ...base, totalKm: 80, startPercent: 80, chargers: [ch("a", 40)], usableAt: open });
    expect(r.stops).toEqual([]);
  });
  it("suggests one stop in the later part of the safe stretch", () => {
    const total = fullRange * 0.6;
    const chargers = [ch("early", fullRange * 0.1), ch("late", fullRange * 0.25)];
    const r = chooseStops({ ...base, totalKm: total, startPercent: 40, chargers, usableAt: open });
    expect(r.stops.map((s) => s.id)).toEqual(["late"]);
    expect(r.stops[0].arrivalPercent).toBeGreaterThanOrEqual(10);
  });
  it("never picks a charger beyond where 10% is left", () => {
    const total = fullRange * 0.6;
    const r = chooseStops({ ...base, totalKm: total, startPercent: 40, chargers: [ch("far", fullRange * 0.35)], usableAt: open });
    expect(r.stops).toEqual([]);
    expect(r.noCoverageKm).toEqual([0]);
  });
  it("skips closed chargers and chargers more than 5 km off the route", () => {
    const total = fullRange * 0.6;
    const chargers = [ch("closed", fullRange * 0.25, { score: 0.9 }), ch("off", fullRange * 0.25, { detourKm: 6, score: 0.9 }), ch("ok", fullRange * 0.2)];
    const r = chooseStops({ ...base, totalKm: total, startPercent: 40, chargers, usableAt: (id) => id !== "closed" });
    expect(r.stops.map((s) => s.id)).toEqual(["ok"]);
  });
  it("repeats for long trips", () => {
    const total = fullRange * 2;
    const chargers = [0.3, 0.5, 0.8, 1.1, 1.4, 1.7].map((f, i) => ch(`c${i}`, fullRange * f));
    const r = chooseStops({ ...base, totalKm: total, startPercent: 90, chargers, usableAt: open });
    expect(r.stops.length).toBeGreaterThanOrEqual(2);
    expect(r.stops.every((s) => s.arrivalPercent >= 10)).toBe(true);
  });
});

describe("scoreChargers", () => {
  it("ranks cheaper, closer, faster chargers higher", () => {
    const m = scoreChargers([
      { id: "good", price_per_kwh: 0.2, detourKm: 0.5, power_kw: 120, rating: 4, power: "good" },
      { id: "bad", price_per_kwh: 0.5, detourKm: 4, power_kw: 22, rating: 4, power: "neutral" },
    ]);
    expect(m.get("good")!).toBeGreaterThan(m.get("bad")!);
  });
});
