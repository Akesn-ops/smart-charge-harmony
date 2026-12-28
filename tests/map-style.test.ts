import { describe, expect, it } from "vitest";
import { HIDDEN_BASEMAP_LAYERS, mapStyle, tidyBasemap } from "../src/lib/map-style";

describe("map style", () => {
  it("uses light 2D styles for day and night", () => {
    expect(mapStyle(false)).toBe("mapbox://styles/mapbox/streets-v12");
    expect(mapStyle(true)).toBe("mapbox://styles/mapbox/dark-v11");
  });

  it("hides clutter layers that exist and skips missing ones", () => {
    const hidden: string[] = [];
    const map = {
      getLayer: (id: string) => (id === "poi-label" ? {} : undefined),
      setLayoutProperty: (id: string, name: string, value: unknown) => { if (name === "visibility" && value === "none") hidden.push(id); },
    };
    tidyBasemap(map);
    expect(hidden).toEqual(["poi-label"]);
    expect(HIDDEN_BASEMAP_LAYERS).toContain("transit-label");
  });
});
