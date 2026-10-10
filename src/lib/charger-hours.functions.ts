import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { hoursProblem } from "./opening-hours";

const Time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((d) => !Number.isNaN(Date.parse(`${d}T00:00:00Z`)), "Invalid date");

// Hours and closures have no browser write grants; every write checks charger ownership first.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function assertHost(supabase: any, userId: string, chargerId: string) {
  const { data, error } = await supabase.from("chargers").select("id,host_id,country").eq("id", chargerId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data || data.host_id !== userId) throw new Error("Not authorized");
  return data as { id: string; host_id: string; country: string };
}

export const getChargerHours = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const charger = await assertHost(context.supabase, context.userId, data.id);
    const { loadChargerHours } = await import("./charger-hours.server");
    return loadChargerHours(charger.id, charger.country);
  });

export const setChargerHours = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    z.object({
      id: z.string().uuid(),
      // An empty list means open 24 hours.
      hours: z.array(z.object({ weekday: z.number().int().min(0).max(6), opens: Time, closes: Time })).max(70),
    }).parse(raw),
  )
  .handler(async ({ data, context }) => {
    await assertHost(context.supabase, context.userId, data.id);
    if (hoursProblem(data.hours)) throw new Error("invalid_hours");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: delError } = await supabaseAdmin.from("charger_hours").delete().eq("charger_id", data.id);
    if (delError) throw new Error(delError.message);
    if (data.hours.length) {
      const { error } = await supabaseAdmin.from("charger_hours").insert(data.hours.map((h) => ({ charger_id: data.id, weekday: h.weekday, opens: h.opens, closes: h.closes })));
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

export const addChargerClosure = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid(), date: Day }).parse(raw))
  .handler(async ({ data, context }) => {
    await assertHost(context.supabase, context.userId, data.id);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("charger_closures").upsert({ charger_id: data.id, closed_on: data.date }, { onConflict: "charger_id,closed_on", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const removeChargerClosure = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid(), date: Day }).parse(raw))
  .handler(async ({ data, context }) => {
    await assertHost(context.supabase, context.userId, data.id);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("charger_closures").delete().eq("charger_id", data.id).eq("closed_on", data.date);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
