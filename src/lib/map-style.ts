/** Mapbox Standard: coloured basemap (sea, parks, roads, buildings) with a built-in night look. */
export const MAP_STYLE = "mapbox://styles/mapbox/standard";

/** Basemap settings for the Standard style: day or night, and no shop/transit icon clutter. */
export function basemapConfig(dark: boolean) {
  return {
    lightPreset: dark ? "night" : "day",
    showPointOfInterestLabels: false,
    showTransitLabels: false,
  };
}
