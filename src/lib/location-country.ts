import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import type { MultiPolygon, Polygon } from "geojson";
import boundaries from "./country-boundaries.json";

/** Coordinates remain in this call only; matching uses actual outlines, not search boxes. */
export function countryAtLocation(latitude: number, longitude: number): string | undefined {
  return Object.entries(boundaries).find(([, geometry]) => booleanPointInPolygon([longitude, latitude], geometry as Polygon | MultiPolygon))?.[0];
}