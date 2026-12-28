import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { mapStyle, tidyBasemap } from "@/lib/map-style";
import { serviceLang } from "@/lib/languages";

/** Small map with one draggable pin. The pin position is the authority. */
export default function PinMap({
  lat,
  lng,
  onDrag,
}: {
  lat: number;
  lng: number;
  onDrag: (lat: number, lng: number) => void;
}) {
  const { i18n } = useTranslation();
  const rtl = !i18n.language?.startsWith("en");
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const pinRef = useRef<mapboxgl.Marker | null>(null);
  const cb = useRef(onDrag);
  cb.current = onDrag;
  const token = import.meta.env.VITE_LOVABLE_CONNECTOR_MAPBOX_PUBLIC_TOKEN as string | undefined;

  useEffect(() => {
    if (!box.current || !token) return;
    mapboxgl.accessToken = token;
    const dark = document.documentElement.classList.contains("dark");
    const map = new mapboxgl.Map({
      container: box.current,
      style: mapStyle(dark),
      language: serviceLang(i18n.language),
      center: [lng, lat],
      zoom: 15,
    });
    map.on("style.load", () => tidyBasemap(map));
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), rtl ? "top-left" : "top-right");
    const pin = new mapboxgl.Marker({ draggable: true, color: "#14b8a6" }).setLngLat([lng, lat]).addTo(map);
    pin.on("dragend", () => {
      const p = pin.getLngLat();
      cb.current(p.lat, p.lng);
    });
    map.on("click", (e) => {
      pin.setLngLat(e.lngLat);
      cb.current(e.lngLat.lat, e.lngLat.lng);
    });
    const ro = new ResizeObserver(() => map.resize());
    ro.observe(box.current);
    mapRef.current = map;
    pinRef.current = pin;
    return () => {
      ro.disconnect();
      map.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, rtl]);

  // External changes (address picked) move the pin and camera.
  useEffect(() => {
    const pin = pinRef.current;
    const map = mapRef.current;
    if (!pin || !map) return;
    const cur = pin.getLngLat();
    if (Math.abs(cur.lat - lat) < 1e-7 && Math.abs(cur.lng - lng) < 1e-7) return;
    pin.setLngLat([lng, lat]);
    map.easeTo({ center: [lng, lat], zoom: Math.max(map.getZoom(), 15) });
  }, [lat, lng]);

  return <div ref={box} className="h-64 w-full overflow-hidden rounded-xl border border-border" />;
}
