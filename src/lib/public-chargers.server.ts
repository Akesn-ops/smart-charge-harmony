/**
 * Server-only scope for every public charger query.
 * Public chargers come from every open country. Demo chargers are left out of a country
 * once an admin hides them there, or once it has enough real approved public chargers.
 */
export type PublicChargerScope = { openCountries: string[]; demoHiddenIn: string[] };

export async function publicChargerScope(): Promise<PublicChargerScope> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("countries").select("code,demo_hidden,demo_hide_threshold").eq("is_open", true);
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
  };
}

/** PostgREST `or` filter that drops demo chargers in hidden countries, or null when none are hidden. */
export function demoFilter(scope: PublicChargerScope): string | null {
  return scope.demoHiddenIn.length ? `is_demo.eq.false,country.not.in.(${scope.demoHiddenIn.join(",")})` : null;
}
