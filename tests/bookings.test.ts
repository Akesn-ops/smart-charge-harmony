import { describe, expect, it } from "vitest";
import { reservationStep, sessionStep, splitBookings } from "../src/lib/bookings";

const now = Date.parse("2026-11-13T12:00:00Z");
const res = (id: string, status: string, end = "2026-11-13T14:00:00Z") => ({ id, status, start_at: "2026-11-13T13:00:00Z", end_at: end });
const ses = (id: string, status: string, reservation_id: string | null = null) => ({ id, status, reservation_id, created_at: "2026-11-13T11:00:00Z" });

describe("driver bookings", () => {
  it("gives each current booking exactly one next step", () => {
    expect(reservationStep("pending")).toBe("directions");
    expect(reservationStep("confirmed")).toBe("arrived");
    expect(sessionStep("active")).toBe("reading");
    expect(sessionStep("stopped")).toBe("reading");
    expect(sessionStep("awaiting_payment")).toBe("pay");
  });
  it("offers no step once a booking is over", () => {
    for (const s of ["cancelled", "rejected", "no_show", "completed", "checked_in"]) expect(reservationStep(s)).toBeNull();
    expect(sessionStep("settled")).toBeNull();
  });
  it("shows a booking once: the session replaces its reservation", () => {
    const out = splitBookings([res("r1", "checked_in"), res("r2", "confirmed")], [ses("s1", "active", "r1")], now);
    expect(out.currentSessions.map((s) => s.id)).toEqual(["s1"]);
    expect(out.currentReservations.map((r) => r.id)).toEqual(["r2"]);
    expect(out.pastReservations).toEqual([]);
  });
  it("moves finished, cancelled and expired bookings to the past", () => {
    const out = splitBookings([res("r1", "cancelled"), res("r2", "pending", "2026-11-12T10:00:00Z"), res("r3", "completed")], [ses("s3", "settled", "r3")], now);
    expect(out.currentReservations).toEqual([]);
    expect(out.currentSessions).toEqual([]);
    expect(out.pastReservations.map((r) => r.id)).toEqual(["r1", "r2"]);
    expect(out.pastSessions.map((s) => s.id)).toEqual(["s3"]);
  });
});
