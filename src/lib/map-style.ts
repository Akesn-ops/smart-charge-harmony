/**
 * Flat 2D basemaps: much lighter to download and draw than Mapbox Standard (3D buildings, lighting),
 * which matters most on phones. Day and night are separate styles, so a theme change swaps the style.
 */
export const MAP_STYLE_DAY = "mapbox://styles/mapbox/streets-v12";
export const MAP_STYLE_NIGHT = "mapbox://styles/mapbox/dark-v11";

export function mapStyle(dark: boolean): string {
  return dark ? MAP_STYLE_NIGHT : MAP_STYLE_DAY;
}

/** Layers hidden on every basemap so chargers stand out: shop and transit icons. */
export const HIDDEN_BASEMAP_LAYERS = ["poi-label", "transit-label"] as const;

/** Hides basemap clutter. Safe to call on any style: missing layers are skipped. */
export function tidyBasemap(map: { getLayer(id: string): unknown; setLayoutProperty(id: string, name: string, value: unknown): unknown }): void {
  for (const id of HIDDEN_BASEMAP_LAYERS) {
    if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", "none");
  }
}

let mapModule: Promise<unknown> | null = null;
/** Starts downloading the map code ahead of time (e.g. on the home screen), once. */
export function preloadMap(): void {
  if (typeof window === "undefined" || mapModule) return;
  mapModule = import("@/components/MapboxMap").catch(() => {
    mapModule = null;
  });
}
