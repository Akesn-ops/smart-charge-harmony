export type TripStop = {
  chargerId: string;
  name: string;
  city: string | null;
  latitude: number;
  longitude: number;
  power_kw: number;
  price_per_kwh: number;
  currency: string;
  connector: string;
  rating: number;
  detourKm: number;
  chargeToPercent: number;
  kmIntoTrip: number;
  reason: StopReason;
};

export type StopReason = "cheapest" | "fastest" | "closest" | "best";

export type Place = {
  id: string;
  name: string;
  detail: string;
  latitude: number;
  longitude: number;
};

export type TripPlan = {
  origin: { name: string; latitude: number; longitude: number };
  destination: { name: string; latitude: number; longitude: number };
  distanceKm: number;
  durationMin: number;
  routeLine: [number, number][];
  corridorChargers: TripCorridorCharger[];
  stops: TripStop[];
  warnings: string[];
  aiText: string | null;
};

export type TripCorridorCharger = {
  id: string;
  name: string;
  city: string | null;
  latitude: number;
  longitude: number;
  power_kw: number;
  price_per_kwh: number;
  currency: string;
  connector: string;
  is_available: boolean;
  rating: number;
  /** Km off the route (straight line to the nearest route segment). */
  detourKm: number;
  /** Km along the route at the closest point. */
  kmAlong: number;
  /** Switched off, closed when the driver would get there, or reported without power. */
  unavailable: boolean;
  /** Higher is better; see scoreChargers. */
  score: number;
};

export function haversineKm(a: [number, number], b: [number, number]) {
  const R = 6371;
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/** Min distance (km) from point p to the segment a-b (planar approximation, fine for short segments). */
export function pointToSegmentKm(p: [number, number], a: [number, number], b: [number, number]) {
  const latScale = 111.32;
  const lngScale = 111.32 * Math.cos((p[0] * Math.PI) / 180);
  const px = p[1] * lngScale;
  const py = p[0] * latScale;
  const ax = a[1] * lngScale;
  const ay = a[0] * latScale;
  const bx = b[1] * lngScale;
  const by = b[0] * latScale;
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return Math.hypot(px - cx, py - cy);
}

/** Min distance (km) from a point to any segment of the polyline. */
export function distanceToRouteKm(p: [number, number], line: [number, number][]) {
  let min = Infinity;
  for (let i = 0; i < line.length - 1; i++) {
    const d = pointToSegmentKm(p, line[i], line[i + 1]);
    if (d < min) min = d;
  }
  return min;
}

/** Usable range in km for the given battery state. */
export function rangeKm(batteryKwh: number, percent: number, consumptionKwhPer100km: number) {
  return ((batteryKwh * (percent / 100)) / consumptionKwhPer100km) * 100 * 0.85;
}

export const LOW_ARRIVAL_PERCENT = 15;
export const MIN_ARRIVAL_PERCENT = 10;
export const CHARGE_TO_PERCENT = 80;
export const MAX_STOP_DETOUR_KM = 5;
const MAX_POWER_KW = 150;

export type PowerSignal = "good" | "neutral";

/**
 * Score chargers 0..1+ (higher is better): price per kWh (cheaper), detour (less), power (faster),
 * a recent grid/generator report and rating as a light tie-break. Price is compared across the given set.
 */
export function scoreChargers(
  chargers: { id: string; price_per_kwh: number; detourKm: number; power_kw: number; rating: number; power: PowerSignal }[],
): Map<string, number> {
  const prices = chargers.map((c) => c.price_per_kwh);
  const lo = Math.min(...prices);
  const span = Math.max(...prices) - lo;
  const out = new Map<string, number>();
  for (const c of chargers) {
    const price = span > 0 ? 1 - (c.price_per_kwh - lo) / span : 1;
    const detour = Math.max(0, 1 - c.detourKm / MAX_STOP_DETOUR_KM);
    const power = Math.min(c.power_kw, MAX_POWER_KW) / MAX_POWER_KW;
    const rating = Math.max(0, Math.min(c.rating, 5)) / 5;
    out.set(c.id, price * 0.4 + detour * 0.25 + power * 0.2 + (c.power === "good" ? 0.1 : 0) + rating * 0.05);
  }
  return out;
}

export type PlannerCharger = {
  id: string;
  kmAlong: number;
  detourKm: number;
  power_kw: number;
  price_per_kwh: number;
  score: number;
};

export type ChosenStop = { id: string; kmAlong: number; arrivalPercent: number; reason: StopReason };

/**
 * Walks the route and picks charging stops. A stop is only added when the car would otherwise
 * arrive anywhere with under 15% left; it must lie where the car still has at least 10% on arrival,
 * preferring the later half of that stretch. After each stop the car leaves with 80%.
 * `usableAt(id, minutesFromNow)` says whether a charger is on, open and powered at the expected arrival.
 */
export function chooseStops(o: {
  totalKm: number;
  durationMin: number;
  batteryKwh: number;
  consumptionKwhPer100km: number;
  startPercent: number;
  chargers: PlannerCharger[];
  usableAt: (id: string, minutesFromNow: number) => boolean;
}): { stops: ChosenStop[]; noCoverageKm: number[] } {
  const kmPerPercent = rangeKm(o.batteryKwh, 100, o.consumptionKwhPer100km) / 100;
  const minPerKm = o.totalKm > 0 ? o.durationMin / o.totalKm : 0;
  const stops: ChosenStop[] = [];
  const noCoverageKm: number[] = [];
  const used = new Set<string>();
  let pos = 0;
  let percent = o.startPercent;
  let elapsedMin = 0;
  while (percent - (o.totalKm - pos) / kmPerPercent < LOW_ARRIVAL_PERCENT) {
    const hi = Math.min(pos + (percent - MIN_ARRIVAL_PERCENT) * kmPerPercent, o.totalKm);
    const usable = o.chargers.filter(
      (c) =>
        !used.has(c.id) &&
        c.detourKm <= MAX_STOP_DETOUR_KM &&
        c.kmAlong > pos + 1 &&
        c.kmAlong <= hi &&
        o.usableAt(c.id, elapsedMin + (c.kmAlong - pos) * minPerKm),
    );
    if (!usable.length) {
      noCoverageKm.push(pos);
      break;
    }
    const late = usable.filter((c) => c.kmAlong >= pos + (hi - pos) / 2);
    const pool = late.length ? late : usable;
    const best = pool.reduce((a, c) => (c.score > a.score ? c : a));
    const arrivalPercent = percent - (best.kmAlong - pos) / kmPerPercent;
    const reason: StopReason =
      pool.length < 2
        ? "best"
        : best.price_per_kwh <= Math.min(...pool.map((c) => c.price_per_kwh))
          ? "cheapest"
          : best.power_kw >= Math.max(...pool.map((c) => c.power_kw))
            ? "fastest"
            : best.detourKm <= Math.min(...pool.map((c) => c.detourKm))
              ? "closest"
              : "best";
    stops.push({ id: best.id, kmAlong: best.kmAlong, arrivalPercent, reason });
    used.add(best.id);
    const chargeMin = best.power_kw > 0 ? (((CHARGE_TO_PERCENT - arrivalPercent) / 100) * o.batteryKwh / best.power_kw) * 60 : 0;
    elapsedMin += (best.kmAlong - pos) * minPerKm + Math.max(0, chargeMin);
    pos = best.kmAlong;
    percent = Math.max(arrivalPercent, CHARGE_TO_PERCENT);
  }
  return { stops, noCoverageKm };
}

/** Km along the route at the vertex nearest to p (routes from Mapbox are dense enough for this). */
export function kmAlongRoute(p: [number, number], line: [number, number][], cum: number[]) {
  let best = 0;
  let min = Infinity;
  for (let i = 0; i < line.length; i++) {
    const d = haversineKm(p, line[i]);
    if (d < min) {
      min = d;
      best = i;
    }
  }
  return cum[best] ?? 0;
}
