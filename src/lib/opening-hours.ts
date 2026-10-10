// Opening hours shared by the browser and server functions. Mirrors the database rule:
// no hour rows means open 24 hours, closed dates always close the whole local day, and a
// booking must fit inside one range on one local day. closes "00:00" means midnight.

export type HoursRange = { weekday: number; opens: string; closes: string };
export type ChargerHours = { hours: HoursRange[]; closures: string[]; time_zone: string };

export const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;
const DAY_MS = 86_400_000;
const TIME = /^([01]\d|2[0-3]):([0-5]\d)(:\d\d)?$/;

/** "08:00:00" or "08:00" → "08:00". */
export function hhmm(time: string) {
  return time.slice(0, 5);
}

function minutes(time: string) {
  const m = TIME.exec(time);
  if (!m) return NaN;
  return Number(m[1]) * 60 + Number(m[2]);
}

function closesAt(range: HoursRange) {
  const c = minutes(range.closes);
  return c === 0 ? 1440 : c;
}

/** Returns the first problem with a weekly schedule, or null when it is valid. */
export function hoursProblem(ranges: HoursRange[]): "invalid" | "order" | "overlap" | null {
  for (const r of ranges) {
    if (!Number.isInteger(r.weekday) || r.weekday < 0 || r.weekday > 6) return "invalid";
    if (Number.isNaN(minutes(r.opens)) || Number.isNaN(minutes(r.closes))) return "invalid";
    if (closesAt(r) <= minutes(r.opens)) return "order";
  }
  for (const day of WEEKDAYS) {
    const sorted = ranges.filter((r) => r.weekday === day).sort((a, b) => minutes(a.opens) - minutes(b.opens));
    for (let i = 1; i < sorted.length; i++) if (minutes(sorted[i]!.opens) < closesAt(sorted[i - 1]!)) return "overlap";
  }
  return null;
}

/** Local calendar date (YYYY-MM-DD), weekday (0 = Sunday) and minute of day in a time zone. */
export function localParts(date: Date, timeZone: string) {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date);
  } catch {
    parts = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date);
  }
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { date: `${get("year")}-${get("month")}-${get("day")}`, weekday, minute: (Number(get("hour")) % 24) * 60 + Number(get("minute")) };
}

/** True when a booking from start to end fits the charger's hours and avoids its closed dates. */
export function fitsHours(h: ChargerHours, start: Date, end: Date) {
  if (!(end > start)) return false;
  const s = localParts(start, h.time_zone);
  const e = localParts(end, h.time_zone);
  const endsAtMidnight = e.minute === 0 && end.getTime() - start.getTime() <= DAY_MS && e.date !== s.date;
  const lastDay = endsAtMidnight ? s.date : e.date;
  if (h.closures.includes(s.date) || h.closures.includes(lastDay)) return false;
  if (!h.hours.length) {
    // Open 24 hours: only closed dates in between can block a longer booking.
    for (let t = start.getTime(); t < end.getTime(); t += DAY_MS) if (h.closures.includes(localParts(new Date(t), h.time_zone).date)) return false;
    return true;
  }
  if (lastDay !== s.date) return false;
  const endMinute = endsAtMidnight ? 1440 : e.minute;
  return h.hours.some((r) => r.weekday === s.weekday && minutes(r.opens) <= s.minute && endMinute <= closesAt(r));
}

export type OpenState =
  | { kind: "always" }
  | { kind: "open"; closes: string }
  | { kind: "closed"; opens?: string; weekday?: number };

/** Current open/closed state with the next change, in the charger's time zone. */
export function openState(h: ChargerHours, now = new Date()): OpenState {
  const today = localParts(now, h.time_zone);
  const closedToday = h.closures.includes(today.date);
  if (!h.hours.length && !closedToday) return { kind: "always" };
  if (!closedToday) {
    const current = h.hours.find((r) => r.weekday === today.weekday && minutes(r.opens) <= today.minute && today.minute < closesAt(r));
    if (current) return { kind: "open", closes: hhmm(current.closes) };
  }
  for (let d = 0; d < 8; d++) {
    const day = d === 0 ? today : localParts(new Date(now.getTime() + d * DAY_MS), h.time_zone);
    if (h.closures.includes(day.date)) continue;
    if (!h.hours.length) return { kind: "closed", opens: "00:00", weekday: day.weekday };
    const next = h.hours
      .filter((r) => r.weekday === day.weekday && (d > 0 || minutes(r.opens) > today.minute))
      .sort((a, b) => minutes(a.opens) - minutes(b.opens))[0];
    if (next) return { kind: "closed", opens: hhmm(next.opens), weekday: d === 0 ? undefined : day.weekday };
  }
  return { kind: "closed" };
}

export function isOpenNow(h: ChargerHours | undefined, now = new Date()) {
  if (!h) return true;
  return openState(h, now).kind !== "closed";
}
