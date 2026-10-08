export const POWER_STATUSES = ["mains", "generator", "no_power"] as const;
export type PowerStatus = (typeof POWER_STATUSES)[number];
export type PowerReport = { charger_id: string; status: string; changed_at: string; reported_at: string };
export const POWER_FRESHNESS_MS = 6 * 60 * 60 * 1000;
export function isPowerStale(report: PowerReport | undefined, now = Date.now()) {
  return !report || !Number.isFinite(Date.parse(report.reported_at)) || now - Date.parse(report.reported_at) > POWER_FRESHNESS_MS;
}
export function isPoweredNow(report: PowerReport | undefined, now = Date.now()) {
  return !!report && report.status !== "no_power" && !isPowerStale(report, now);
}
export function powerDotClass(report: PowerReport | undefined, now = Date.now()) {
  if (isPowerStale(report, now)) return "bg-no-power";
  return report?.status === "mains" ? "bg-mains" : report?.status === "generator" ? "bg-generator" : "bg-no-power";
}