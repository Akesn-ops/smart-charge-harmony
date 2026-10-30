/** Plug types a host can pick, in the order shown. */
export const PLUGS = ["type2", "ccs", "chademo", "nacs", "tesla", "schuko"] as const;
export type Plug = (typeof PLUGS)[number];

/** Usual power range per plug. Outside it the host is asked to check the label plate once. */
export const PLUG_POWER: Record<Plug, { min: number; max: number; current: "ac" | "dc" | "ac_dc" }> = {
  schuko: { min: 1, max: 3.7, current: "ac" },
  type2: { min: 3, max: 43, current: "ac" },
  ccs: { min: 20, max: 400, current: "dc" },
  chademo: { min: 20, max: 150, current: "dc" },
  nacs: { min: 3, max: 325, current: "ac_dc" },
  tesla: { min: 3, max: 325, current: "ac_dc" },
};

/** "too_high" / "too_low" when the power does not fit the plug, otherwise null. */
export function plugPowerWarning(plug: Plug, powerKw: number): "too_high" | "too_low" | null {
  const range = PLUG_POWER[plug];
  if (!Number.isFinite(powerKw) || powerKw <= 0) return null;
  if (powerKw > range.max) return "too_high";
  if (powerKw < range.min) return "too_low";
  return null;
}
