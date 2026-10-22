import mapboxgl from "mapbox-gl";
import { serviceLang } from "@/lib/languages";
import "mapbox-gl/dist/mapbox-gl.css";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { LocateFixed } from "lucide-react";
import { formatMoney, formatUsd, MAP_CENTER, MAP_ZOOM } from "@/lib/country";
import type { MapCharger, MapPoint } from "@/lib/map-types";
import { isPowerStale } from "@/lib/power-status";

const ROUTE_SRC = "cl-route";
const STYLES = {
  light: "mapbox://styles/mapbox/light-v11",
  dark: "mapbox://styles/mapbox/dark-v11",
};

function isDarkTheme() {
  const root = document.documentElement;
  if (root.classList.contains("dark")) return true;
  if (root.classList.contains("light")) return false;
  // Fall back to the actual page background brightness.
  const bg = getComputedStyle(document.body).backgroundColor.match(/\d+/g)?.map(Number) ?? [255, 255, 255];
  return (bg[0] * 299 + bg[1] * 587 + bg[2] * 114) / 1000 < 128;
}

let rtlRequested = false;
function ensureRtlPlugin() {
  if (rtlRequested) return;
  rtlRequested = true;
  // Some mapbox-gl type versions omit these static methods; they exist at runtime.
  const rtl = mapboxgl as unknown as {
    getRTLTextPluginStatus: () => string;
    setRTLTextPlugin: (url: string, cb: (error?: unknown) => void, lazy?: boolean) => void;
  };
  if (rtl.getRTLTextPluginStatus() === "unavailable") {
    rtl.setRTLTextPlugin(
      "https://api.mapbox.com/mapbox-gl-js/plugins/mapbox-gl-rtl-text/v0.3.0/mapbox-gl-rtl-text.js",
      () => {},
      true,
    );
  }
}

/** Calm, Uber-like basemap: drop POI/transit clutter, labels in the app language. */
function calmStyle(map: mapboxgl.Map, lang: string) {
  for (const layer of map.getStyle()?.layers ?? []) {
    if (/poi|transit|airport|natural-point|water-point/.test(layer.id)) {
      map.setLayoutProperty(layer.id, "visibility", "none");
    } else if (layer.type === "symbol" && map.getLayoutProperty(layer.id, "text-field")) {
      map.setLayoutProperty(layer.id, "text-field", ["coalesce", ["get", `name_${lang}`], ["get", "name"]]);
    }
  }
}

function drawRoute(map: mapboxgl.Map, line?: [number, number][]) {
  const data = {
    type: "Feature" as const,
    properties: {},
    geometry: { type: "LineString" as const, coordinates: (line ?? []).map(([lat, lng]) => [lng, lat]) },
  };
  const src = map.getSource(ROUTE_SRC) as mapboxgl.GeoJSONSource | undefined;
  if (src) {
    src.setData(data);
    return;
  }
  map.addSource(ROUTE_SRC, { type: "geojson", data });
  map.addLayer({
    id: "cl-route-casing",
    type: "line",
    source: ROUTE_SRC,
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": getComputedStyle(document.documentElement).getPropertyValue("--route-casing").trim(), "line-width": 9 },
  });
  map.addLayer({
    id: "cl-route-line",
    type: "line",
    source: ROUTE_SRC,
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": getComputedStyle(document.documentElement).getPropertyValue("--route-line").trim(), "line-width": 5 },
  });
}

const CHARGER_SRC = "cl-chargers";

/** Clustered charger points: the source groups nearby chargers when zoomed out. */
function drawChargerClusters(map: mapboxgl.Map, chargers: MapCharger[]) {
  const data: GeoJSON.FeatureCollection = {
    type: "FeatureCollection",
    features: chargers.map((c) => ({
      type: "Feature",
      properties: { id: c.id },
      geometry: { type: "Point", coordinates: [c.longitude, c.latitude] },
    })),
  };
  const src = map.getSource(CHARGER_SRC) as mapboxgl.GeoJSONSource | undefined;
  if (src) {
    src.setData(data);
    return;
  }
  // Only used for grouping; the groups themselves are drawn as HTML markers (see clusterEl).
  map.addSource(CHARGER_SRC, { type: "geojson", data, cluster: true, clusterMaxZoom: 13, clusterRadius: 48 });
}

/** Compact pin: just the price; demo chargers get a lighter outline. */
function pillEl(c: MapCharger, selected: boolean, stopNo = 0) {
  const el = document.createElement("button");
  el.type = "button";
  el.setAttribute("aria-label", `${c.name} ${formatMoney(c.price_per_kwh, c.currency)}/kWh`);
  el.dir = "ltr";
  el.className = "map-price-pin";
  el.dataset.charger = c.id;
  el.dataset.demo = String(!!c.is_demo);
  el.style.zIndex = "2";
  el.dataset.selected = String(selected);
  el.dataset.unavailable = String(!c.is_available);
  el.dataset.closed = String(!!c.closed);
  el.dataset.stop = String(stopNo > 0);
  el.setAttribute("aria-pressed", String(selected || stopNo > 0));
  const price = document.createElement("bdi");
  price.className = "map-pin-price";
  price.dir = "ltr";
  price.textContent = `${stopNo ? `${stopNo} · ` : ""}${formatUsd(c.price_per_kwh, c.currency)}`;
  el.append(price);
  return el;
}

const PLUG_ICON =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/></svg>';

/** Group of nearby chargers: same pill as the price pins, with a plug and the count. */
function clusterEl(count: number, label: string) {
  const el = document.createElement("button");
  el.type = "button";
  el.dir = "ltr";
  el.className = "map-price-pin map-cluster-pin";
  el.style.zIndex = "0";
  el.setAttribute("aria-label", label);
  el.innerHTML = `<span class="map-cluster-inner">${PLUG_ICON}<bdi class="map-pin-price">${count}</bdi></span>`;
  return el;
}

function endpointEl(kind: "start" | "end") {
  const el = document.createElement("div");
  el.className = "map-endpoint";
  el.dataset.kind = kind;
  el.style.zIndex = "3";
  return el;
}

export default function MapboxMap({
  chargers,
  center = MAP_CENTER,
  selectedId,
  onSelect,
  routeLine,
  start,
  end,
  bottomPadding = 0,
  stopIds = [],
  onViewChange,
  onMapClick,
}: {
  chargers: MapCharger[];
  center?: [number, number];
  selectedId?: string;
  onSelect?: (id: string) => void;
  routeLine?: [number, number][];
  start?: MapPoint | null;
  end?: MapPoint | null;
  bottomPadding?: number;
  stopIds?: string[];
  /** Called with [lat, lng] after the driver pans or zooms the map themselves. */
  onViewChange?: (center: [number, number]) => void;
  /** Called when the driver taps the map itself (not a pin), e.g. to collapse the sheet. */
  onMapClick?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = serviceLang(i18n.language);
  const rtl = lang === "ar";
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const geoRef = useRef<mapboxgl.GeolocateControl | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);
  const clusterMarkersRef = useRef<Map<number, mapboxgl.Marker>>(new Map());
  const routeRef = useRef(routeLine);
  routeRef.current = routeLine;
  const chargersRef = useRef(chargers);
  chargersRef.current = chargers;
  const viewRef = useRef(onViewChange);
  viewRef.current = onViewChange;
  const mapClickRef = useRef(onMapClick);
  mapClickRef.current = onMapClick;
  const [ready, setReady] = useState(0);
  const [geoError, setGeoError] = useState(false);
  const token = import.meta.env.VITE_LOVABLE_CONNECTOR_MAPBOX_PUBLIC_TOKEN as string | undefined;

  // Create map once.
  useEffect(() => {
    if (!box.current || !token) return;
    mapboxgl.accessToken = token;
    ensureRtlPlugin();
    const map = new mapboxgl.Map({
      container: box.current,
      style: isDarkTheme() ? STYLES.dark : STYLES.light,
      center: [center[1], center[0]],
      zoom: MAP_ZOOM,
      attributionControl: true,
    });
    mapRef.current = map;
    const clusterMarkers = clusterMarkersRef.current;
    const side = rtl ? "top-left" : "top-right";
    map.addControl(new mapboxgl.NavigationControl({ visualizePitch: true }), side);
    const geo = new mapboxgl.GeolocateControl({
      positionOptions: { enableHighAccuracy: true },
      trackUserLocation: false,
      showUserLocation: true,
      showAccuracyCircle: true,
      fitBoundsOptions: { maxZoom: 14 },
    });
    geo.on("error", () => setGeoError(true));
    geo.on("geolocate", () => setGeoError(false));
    map.addControl(geo, side);
    geoRef.current = geo;
    map.on("moveend", (e) => {
      if (!("originalEvent" in e) || !e.originalEvent) return;
      const c = map.getCenter();
      viewRef.current?.([c.lat, c.lng]);
    });
    map.on("click", (e) => {
      // Pin clicks stopPropagation on their element, so this only fires for the map itself.
      if ((e.originalEvent.target as HTMLElement | null)?.closest(".map-price-pin, .map-cluster-pin")) return;
      mapClickRef.current?.();
    });

    const onStyle = () => {
      calmStyle(map, lang);
      drawRoute(map, routeRef.current);
      drawChargerClusters(map, chargersRef.current);
      setReady((n) => n + 1);
    };
    map.on("style.load", onStyle);

    // Keep the canvas sized to its container (mobile/desktop layout changes).
    const ro = new ResizeObserver(() => map.resize());
    ro.observe(box.current);

    // Follow app theme changes.
    let currentStyle = isDarkTheme() ? STYLES.dark : STYLES.light;
    const obs = new MutationObserver(() => {
      const want = isDarkTheme() ? STYLES.dark : STYLES.light;
      if (want !== currentStyle) { currentStyle = want; map.setStyle(want); }
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    return () => {
      obs.disconnect();
      ro.disconnect();
      clusterMarkers.clear();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, rtl]);

  // Language of labels.
  useEffect(() => {
    const map = mapRef.current;
    if (map && ready) calmStyle(map, lang);
  }, [lang, ready]);

  // Markers + clusters.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    if (ready) drawChargerClusters(map, chargers);
    // Hide the price pins that are folded into a cluster circle.
    const syncClusters = () => {
      const src = map.getSource(CHARGER_SRC) as mapboxgl.GeoJSONSource | undefined;
      if (!src) return;
      const clustered = new Set<string>();
      // One feature per group (a group can appear in several tiles), inside the current view.
      const bounds = map.getBounds();
      const byCluster = new Map<number, mapboxgl.GeoJSONFeature>();
      for (const f of map.querySourceFeatures(CHARGER_SRC, { filter: ["has", "point_count"] })) {
        const id = f.properties?.cluster_id;
        if (id == null || byCluster.has(id)) continue;
        const [lng, lat] = (f.geometry as GeoJSON.Point).coordinates;
        if (bounds && bounds.contains([lng, lat])) byCluster.set(id, f);
      }
      for (const [id, m] of clusterMarkersRef.current) {
        if (!byCluster.has(id)) { m.remove(); clusterMarkersRef.current.delete(id); }
      }
      for (const [id, f] of byCluster) {
        const count = Number(f.properties?.point_count ?? 0);
        const existing = clusterMarkersRef.current.get(id);
        if (existing) {
          const el = existing.getElement();
          const label = el.querySelector("bdi");
          if (label && label.textContent !== String(count)) {
            label.textContent = String(count);
            el.setAttribute("aria-label", t("trip.cluster_label", { count }));
          }
          continue;
        }
        const el = clusterEl(count, t("trip.cluster_label", { count }));
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          src.getClusterExpansionZoom(id, (err, zoom) => {
            if (err || zoom == null) return;
            map.easeTo({ center: (f.geometry as GeoJSON.Point).coordinates as [number, number], zoom });
          });
        });
        clusterMarkersRef.current.set(id, new mapboxgl.Marker({ element: el, anchor: "center" }).setLngLat((f.geometry as GeoJSON.Point).coordinates as [number, number]).addTo(map));
      }
      const clusters = [...byCluster.values()];
      let pending = clusters.length;
      const apply = () => {
        // Pins inside a cluster are hidden; of pins that would overlap, only the first (selected/stops first) shows.
        const pins = markersRef.current
          .map((m) => m.getElement() as HTMLElement)
          .filter((el) => el.dataset.charger);
        const rank = (el: HTMLElement) => (el.dataset.selected === "true" || el.dataset.stop === "true" ? 0 : 1);
        const shown: { x: number; y: number }[] = [];
        for (const el of pins.sort((a, b) => rank(a) - rank(b))) {
          const m = markersRef.current.find((mk) => mk.getElement() === el)!;
          const pt = map.project(m.getLngLat());
          const hide =
            clustered.has(el.dataset.charger!) ||
            (rank(el) === 1 && shown.some((s) => Math.abs(s.x - pt.x) < 64 && Math.abs(s.y - pt.y) < 28));
          el.style.visibility = hide ? "hidden" : "";
          if (!hide) shown.push({ x: pt.x, y: pt.y });
        }
      };
      if (!pending) return apply();
      for (const f of clusters) {
        const clusterId = f.properties?.cluster_id;
        if (clusterId == null) { if (--pending === 0) apply(); continue; }
        src.getClusterLeaves(clusterId, 500, 0, (err, leaves) => {
          if (!err && leaves) for (const leaf of leaves) clustered.add(String(leaf.properties?.id));
          if (--pending === 0) apply();
        });
      }
    };
    map.on("moveend", syncClusters);
    map.on("sourcedata", syncClusters);
    map.on("idle", syncClusters);
    for (const c of chargers) {
      const el = pillEl(c, selectedId === c.id, stopIds.indexOf(c.id) + 1);
      el.setAttribute("aria-label", `${c.name} ${formatMoney(c.price_per_kwh, c.currency)}/kWh · ${!c.powerReport ? t("power.unknown") : isPowerStale(c.powerReport) ? t("power.stale", { status: t(`power.${c.powerReport.status}`) }) : t(`power.${c.powerReport.status}`)}${c.closed ? ` · ${t("hours.closed")}` : ""}${c.is_demo ? ` · ${t("demo_charger.tag")}` : ""}`);
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        onSelect?.(c.id);
      });
      markersRef.current.push(
        new mapboxgl.Marker({ element: el, anchor: "bottom" }).setLngLat([c.longitude, c.latitude]).addTo(map),
      );
    }
    if (start) markersRef.current.push(new mapboxgl.Marker({ element: endpointEl("start") }).setLngLat([start.longitude, start.latitude]).addTo(map));
    if (end) markersRef.current.push(new mapboxgl.Marker({ element: endpointEl("end") }).setLngLat([end.longitude, end.latitude]).addTo(map));
    syncClusters();
    return () => {
      map.off("moveend", syncClusters);
      map.off("sourcedata", syncClusters);
      map.off("idle", syncClusters);
    };
      // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chargers, selectedId, onSelect, start, end, ready, stopIds.join(",")]);

  // Route + camera.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    drawRoute(map, routeLine);
    if (routeLine && routeLine.length > 1) {
      const b = new mapboxgl.LngLatBounds();
      routeLine.forEach(([lat, lng]) => b.extend([lng, lat]));
      map.fitBounds(b, { padding: { top: 60, left: 50, right: 50, bottom: 60 + bottomPadding }, duration: 900 });
    }
  }, [routeLine, ready, bottomPadding]);

  // Recentre when center changes without a route (driver map).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || (routeLine && routeLine.length > 1)) return;
    map.easeTo({ center: [center[1], center[0]] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center[0], center[1]]);

  if (!token) {
    return (
      <div className="grid h-full place-items-center bg-surface p-6 text-center text-sm text-muted-foreground">
        {t("map.no_token")}
      </div>
    );
  }

  return (
    <div className="relative h-full w-full">
      <div ref={box} role="region" aria-label={t("map_search.map_label")} className="cl-mapbox h-full w-full" />
      <Button
        type="button"
        onClick={() => geoRef.current?.trigger()}
        variant="outline"
        className="absolute bottom-8 end-3 z-10 min-h-11 gap-2 rounded-full bg-card px-3 text-xs font-semibold text-card-foreground"
        style={{ marginBottom: bottomPadding }}
      >
        <LocateFixed className="size-4 text-primary" /> {t("map.recentre")}
      </Button>
      {geoError && (
        <p className="absolute bottom-20 end-3 z-10 max-w-[240px] rounded-xl bg-card p-2 text-[11px] text-muted-foreground shadow ring-1 ring-border">
          {t("map.location_denied")}
        </p>
      )}
    </div>
  );
}
