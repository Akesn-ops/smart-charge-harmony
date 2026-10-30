import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const path = z.string().min(1).max(300);

/** The host's own check photos (label plate, power source) for one charger. Never shown to drivers. */
export const getMyChargerChecks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: charger, error } = await context.supabase.from("chargers").select("id,host_id").eq("id", data.id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!charger || charger.host_id !== context.userId) throw new Error("Not authorized");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { signPaths } = await import("./photo-upload.server");
    const { data: row, error: rowError } = await supabaseAdmin.from("charger_checks").select("plate_photo_path,power_photo_path").eq("charger_id", data.id).maybeSingle();
    if (rowError) throw new Error(rowError.message);
    const sign = await signPaths([row?.plate_photo_path, row?.power_photo_path]);
    return {
      plate: row ? { path: row.plate_photo_path, url: sign(row.plate_photo_path) } : null,
      power: row?.power_photo_path ? { path: row.power_photo_path, url: sign(row.power_photo_path) } : null,
    };
  });

/** Save the check photos. The label plate is required; the power-source photo is optional. */
export const saveChargerChecks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid(), platePath: path, powerPath: path.nullable() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: charger, error } = await context.supabase.from("chargers").select("id,host_id").eq("id", data.id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!charger || charger.host_id !== context.userId) throw new Error("Not authorized");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { assertOwnUpload } = await import("./photo-upload.server");
    const { data: old } = await supabaseAdmin.from("charger_checks").select("plate_photo_path,power_photo_path").eq("charger_id", data.id).maybeSingle();
    const kept = new Set([old?.plate_photo_path, old?.power_photo_path].filter(Boolean));
    for (const p of [data.platePath, data.powerPath]) if (p && !kept.has(p)) await assertOwnUpload(context.userId, p);
    const { error: saveError } = await supabaseAdmin.from("charger_checks").upsert({
      charger_id: data.id,
      plate_photo_path: data.platePath,
      power_photo_path: data.powerPath,
      updated_at: new Date().toISOString(),
    });
    if (saveError) throw new Error(saveError.message);
    return { ok: true };
  });
