import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Whether the signed-in driver already answered "did charging work?" for this session. */
export const getMyChargeReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ sessionId: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("charge_reports")
      .select("worked")
      .eq("session_id", data.sessionId)
      .eq("driver_id", context.userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return { answered: !!row, worked: row?.worked ?? null };
  });

/** The driver's answer after a finished session. One answer per session; the database checks the session is theirs. */
export const saveChargeReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    z.object({ sessionId: z.string().uuid(), worked: z.boolean(), power: z.enum(["mains", "generator"]).nullable() }).parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("record_charge_report", {
      _session_id: data.sessionId,
      _driver_id: context.userId,
      _worked: data.worked,
      _power: data.worked ? data.power : null,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** For each visible charger, when a driver last said charging worked. Only times, never who. */
export const listLastWorked = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.rpc("last_worked_charges");
    if (error) throw new Error(error.message);
    return (data ?? []) as { charger_id: string; last_worked_at: string }[];
  });
