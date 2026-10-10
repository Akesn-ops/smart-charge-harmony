import type { ChargerHours } from "./opening-hours";

/** Server-only read of a charger's weekly hours, upcoming closed dates and country time zone. */
export async function loadChargerHours(chargerId: string, country: string): Promise<ChargerHours> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const since = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  const [hours, closures, zone] = await Promise.all([
    supabaseAdmin.from("charger_hours").select("weekday,opens,closes").eq("charger_id", chargerId).order("weekday").order("opens"),
    supabaseAdmin.from("charger_closures").select("closed_on").eq("charger_id", chargerId).gte("closed_on", since).order("closed_on"),
    supabaseAdmin.from("countries").select("time_zone").eq("code", country).maybeSingle(),
  ]);
  for (const r of [hours, closures, zone]) if (r.error) throw new Error(r.error.message);
  return {
    hours: (hours.data ?? []).map((h) => ({ weekday: h.weekday, opens: h.opens.slice(0, 5), closes: h.closes.slice(0, 5) })),
    closures: (closures.data ?? []).map((c) => c.closed_on),
    time_zone: zone.data?.time_zone || "UTC",
  };
}
