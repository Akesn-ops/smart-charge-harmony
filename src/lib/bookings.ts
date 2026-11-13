/** Driver "Bookings" tab: which bookings are current, and the one next step for each. Presentation only. */

export type BookingStep = "directions" | "arrived" | "reading" | "pay";

export type BookingReservation = { id: string; status: string; start_at: string; end_at: string };
export type BookingSession = { id: string; status: string; reservation_id: string | null; created_at: string };

const OPEN_SESSION = ["active", "stopped", "awaiting_payment"];

export function isOpenSession(status: string) {
  return OPEN_SESSION.includes(status);
}

/** Sessions: while charging or waiting for the host's reading the step is the reading; then paying the host. */
export function sessionStep(status: string): BookingStep | null {
  if (status === "active" || status === "stopped") return "reading";
  if (status === "awaiting_payment") return "pay";
  return null;
}

/** Reservations: directions until the host confirms, then check-in on arrival. */
export function reservationStep(status: string): BookingStep | null {
  if (status === "pending") return "directions";
  if (status === "confirmed") return "arrived";
  return null;
}

/**
 * Splits a driver's rows into current and past. A reservation that already has a session is
 * represented by that session only, and a waiting reservation whose slot has ended is past.
 */
export function splitBookings<R extends BookingReservation, S extends BookingSession>(reservations: R[], sessions: S[], now: number = Date.now()) {
  const withSession = new Set(sessions.map((s) => s.reservation_id).filter(Boolean));
  const loose = reservations.filter((r) => !withSession.has(r.id));
  const waiting = (r: R) => reservationStep(r.status) !== null && new Date(r.end_at).getTime() >= now;
  return {
    currentSessions: sessions.filter((s) => isOpenSession(s.status)),
    currentReservations: loose.filter(waiting).sort((a, b) => a.start_at.localeCompare(b.start_at)),
    pastSessions: sessions.filter((s) => !isOpenSession(s.status)),
    pastReservations: loose.filter((r) => !waiting(r)),
  };
}
