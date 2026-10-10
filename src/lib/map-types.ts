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
  is_demo?: boolean;
  powerReport?: import("./power-status").PowerReport;
  /** Outside opening hours or on a closed date right now. */
  closed?: boolean;
};

export type MapPoint = { latitude: number; longitude: number; name?: string };
