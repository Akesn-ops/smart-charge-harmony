import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import { useEffect } from "react";

// Fix default marker icon paths (Leaflet + bundler)
delete (L.Icon.Default.prototype as { _getIconUrl?: unknown })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

export type MapCharger = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  price_per_kwh: number;
  currency: string;
  power_kw: number;
  is_available: boolean;
  city?: string | null;
};

function makePin(charger: MapCharger, selected: boolean) {
  const color = charger.is_available ? "#5cbdb9" : "#3a5a70";
  const glow = selected ? "0 0 18px rgba(92,189,185,0.9)" : "0 0 10px rgba(92,189,185,0.5)";
  const label = `${charger.currency === "USD" ? "$" : ""}${charger.price_per_kwh}${charger.currency !== "USD" ? " " + charger.currency : ""}/kWh`;
  const html = `
    <div style="transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center;">
      <div style="background:${color};color:#0c2340;font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:800;padding:3px 6px;border:1px solid ${color};box-shadow:${glow};white-space:nowrap;border-radius:4px;">${label}</div>
      <div style="width:12px;height:12px;background:${color};border:2px solid rgba(92,189,185,0.9);border-radius:9999px;margin-top:3px;box-shadow:${glow};"></div>
    </div>`;
  return L.divIcon({ html, className: "", iconSize: [0, 0], iconAnchor: [0, 0] });
}

function Recenter({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom(), { animate: true });
  }, [center, map]);
  return null;
}

export default function ChargerMap({
  chargers,
  center = [-33.44, -70.65],
  selectedId,
  onSelect,
  routeLine,
}: {
  chargers: MapCharger[];
  center?: [number, number];
  selectedId?: string;
  onSelect?: (id: string) => void;
  routeLine?: [number, number][];
}) {
  return (
    <MapContainer
      center={center}
      zoom={12}
      className="h-full w-full"
      zoomControl={false}
      style={{ background: "#0c2340" }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Recenter center={center} />
      {routeLine && routeLine.length > 1 && (
        <Polyline positions={routeLine} pathOptions={{ color: "#5cbdb9", weight: 4, opacity: 0.8 }} />
      )}
      {chargers.map((c) => (
        <Marker
          key={c.id}
          position={[c.latitude, c.longitude]}
          icon={makePin(c, selectedId === c.id)}
          eventHandlers={{ click: () => onSelect?.(c.id) }}
        >
          <Popup>
            <strong>{c.name}</strong>
            <br />
            {c.power_kw}kW · {c.currency === "USD" ? "$" : ""}{c.price_per_kwh}{c.currency !== "USD" ? " " + c.currency : ""}/kWh
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
