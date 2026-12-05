/** Great-circle distance in km between two [lat, lng] points. */
export function distanceKm(a: [number, number], b: [number, number]): number {
  const R = 6371;
  const rad = (v: number) => (v * Math.PI) / 180;
  const dLat = rad(b[0] - a[0]);
  const dLng = rad(b[1] - a[1]);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/** The same chargers, nearest to `from` first. Coordinates may arrive as strings from the database. */
export function nearestFirst<T extends { latitude: number | string; longitude: number | string }>(items: readonly T[], from: [number, number]): T[] {
  return [...items].sort((a, b) => distanceKm(from, [Number(a.latitude), Number(a.longitude)]) - distanceKm(from, [Number(b.latitude), Number(b.longitude)]));
}
