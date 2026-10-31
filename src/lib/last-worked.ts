/** A driver's "it worked" is shown for this long, then it is too old to mean anything. */
export const LAST_WORKED_MAX_MS = 14 * 24 * 60 * 60 * 1000;

/** Rounded age for "worked … ago", or null when missing, in the future or too old. */
export function lastWorkedAge(at: string | undefined, now = Date.now()): { value: number; unit: "minute" | "hour" | "day" } | null {
  if (!at) return null;
  const ms = now - Date.parse(at);
  if (!Number.isFinite(ms) || ms < 0 || ms > LAST_WORKED_MAX_MS) return null;
  const minutes = Math.max(1, Math.round(ms / 60_000));
  if (minutes < 60) return { value: minutes, unit: "minute" };
  const hours = Math.round(minutes / 60);
  if (hours < 24) return { value: hours, unit: "hour" };
  return { value: Math.round(hours / 24), unit: "day" };
}
