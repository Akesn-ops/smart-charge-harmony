import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { POWER_STATUSES } from "./power-status";

export const listPowerStatuses = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("charger_power_status").select("charger_id,status,changed_at,reported_at");
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const setChargerPower = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ charger_id: z.string().uuid(), status: z.enum(POWER_STATUSES) }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: charger, error } = await context.supabase.from("chargers").select("id,host_id,country").eq("id", data.charger_id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!charger || charger.host_id !== context.userId) throw new Error("Not authorized");
    const { loadCountrySettings } = await import("./countries.server");
    if (!(await loadCountrySettings(context.supabase, charger.country)).isOpen) throw new Error("Country is not open yet");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: writeError } = await supabaseAdmin.rpc("report_charger_power", { _charger_id: charger.id, _host_id: context.userId, _status: data.status });
    if (writeError) throw new Error(writeError.message);
    return { ok: true };
  });

export const listPowerNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("power_notifications").select("id,charger_name,charger_id,reservation_id,created_at,read_at").eq("user_id", context.userId).is("read_at", null).order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const dismissPowerNotification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: notification, error } = await context.supabase.from("power_notifications").select("id,user_id").eq("id", data.id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!notification || notification.user_id !== context.userId) throw new Error("Not authorized");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: writeError } = await supabaseAdmin.from("power_notifications").update({ read_at: new Date().toISOString() }).eq("id", notification.id).eq("user_id", context.userId);
    if (writeError) throw new Error(writeError.message);
    return { ok: true };
  });