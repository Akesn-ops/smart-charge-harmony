import { abbreviatedDriverName } from "@/lib/driver-name";

/** Call only after restricting rows to the caller's own chargers. */
export async function withHostDriverNames<T extends { driver_id: string }>(rows: T[]) {
  if (!rows.length) return [] as (Omit<T, "driver_id"> & { driver_name: string | null })[];
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const ids = [...new Set(rows.map(row => row.driver_id))];
  const { data, error } = await supabaseAdmin.from("profiles").select("id,full_name").in("id", ids);
  if (error) throw new Error("Could not load driver names");
  const names = new Map((data ?? []).map(profile => [profile.id, abbreviatedDriverName(profile.full_name)]));
  return rows.map(({ driver_id, ...row }) => ({ ...row, driver_name: names.get(driver_id) ?? null }));
}