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
  powerReport?: import("./power-status").PowerReport;
};

export type MapPoint = { latitude: number; longitude: number; name?: string };
