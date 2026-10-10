import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { DEMO_CHARGERS, DEMO_HOST_ID, MIN_PUBLIC_CHARGERS } from "@/lib/demo-network";

/**
 * Makes sure a brand-new deployment never shows an empty map.
 * Idempotent: only seeds when the public network is below the minimum, and
 * only ever inserts rows owned by the dedicated demo host account.
 */
export const ensureDemoNetwork = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;

    const { count, error: cErr } = await supabase
      .from("chargers")
      .select("id", { count: "exact", head: true })
      .eq("visibility", "public")
      .eq("is_available", true);
    if (cErr) throw new Error(cErr.message);

    if ((count ?? 0) >= MIN_PUBLIC_CHARGERS) return { seeded: 0 };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Demo chargers always belong to the dedicated demo host account, never to the caller,
    // so payouts from demo sessions go to that account.
    const rows = DEMO_CHARGERS.map((c) => ({ ...c, host_id: DEMO_HOST_ID, is_demo: true }));
    const { data, error } = await supabaseAdmin.from("chargers").insert(rows).select("id");
    if (error) throw new Error(error.message);
    return { seeded: (data ?? []).length };
  });
