/**
 * Server-only scope for every public charger query.
 * Public chargers come from every open country. Demo chargers are left out of a country
 * once an admin hides them there, or once it has enough real approved public chargers.
 */
export type PublicChargerScope = { openCountries: string[]; demoHiddenIn: string[]; timeZones: Record<string, string> };

export async function publicChargerScope(): Promise<PublicChargerScope> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("countries").select("code,demo_hidden,demo_hide_threshold,time_zone").eq("is_open", true);
  if (error) throw new Error(error.message);
  const open = data ?? [];
  const real = await Promise.all(open.map(async (c) => {
    if (c.demo_hidden) return 0;
    const { count, error: cErr } = await supabaseAdmin
      .from("chargers")
      .select("id", { count: "exact", head: true })
      .eq("country", c.code)
      .eq("is_demo", false)
      .eq("visibility", "public")
      .eq("approval_status", "approved");
    if (cErr) throw new Error(cErr.message);
    return count ?? 0;
  }));
  return {
    openCountries: open.map((c) => c.code),
    demoHiddenIn: open.filter((c, i) => c.demo_hidden || real[i]! >= c.demo_hide_threshold).map((c) => c.code),
    timeZones: Object.fromEntries(open.map((c) => [c.code, c.time_zone || "UTC"])),
  };
}

/** PostgREST `or` filter that drops demo chargers in hidden countries, or null when none are hidden. */
export function demoFilter(scope: PublicChargerScope): string | null {
  return scope.demoHiddenIn.length ? `is_demo.eq.false,country.not.in.(${scope.demoHiddenIn.join(",")})` : null;
}

/** Explicit embedded columns for a charger's weekly hours and closed dates. */
export const HOURS_COLUMNS = "charger_hours(weekday,opens,closes),charger_closures(closed_on)";

type HoursRows = { charger_hours?: { weekday: number; opens: string; closes: string }[] | null; charger_closures?: { closed_on: string }[] | null };

/** Replace embedded hour rows with a client-safe opening-hours block in the charger's country time zone. */
export function withHours<T extends HoursRows & { country: string }>(rows: T[], scope: PublicChargerScope) {
  // Only today onwards (with a day of slack for time zones) is needed by drivers.
  const since = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  return rows.map(({ charger_hours, charger_closures, ...rest }) => ({
    ...rest,
    opening: {
      hours: (charger_hours ?? []).map((h) => ({ weekday: h.weekday, opens: h.opens.slice(0, 5), closes: h.closes.slice(0, 5) })),
      closures: (charger_closures ?? []).map((c) => c.closed_on).filter((d) => d >= since).sort(),
      time_zone: scope.timeZones[rest.country] ?? "UTC",
    },
  }));
}
