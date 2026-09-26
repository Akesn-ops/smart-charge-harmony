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
};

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
