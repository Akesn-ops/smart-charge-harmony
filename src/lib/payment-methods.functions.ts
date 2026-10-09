import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getChargerPaymentMethods = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ chargerId: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    let { data: charger } = await context.supabase.from("chargers").select("country").eq("id", data.chargerId).maybeSingle();
    if (!charger) {
      const { data: session } = await context.supabase.from("charging_sessions").select("id").eq("charger_id", data.chargerId).eq("driver_id", context.userId).limit(1).maybeSingle();
      if (!session) return { methods: [] as string[], allowed: [] as string[] };
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const result = await supabaseAdmin.from("chargers").select("country").eq("id", data.chargerId).maybeSingle();
      charger = result.data;
    }
    if (!charger) return { methods: [] as string[], allowed: [] as string[] };
    const { loadCountrySettings } = await import("./countries.server");
    const allowed = (await loadCountrySettings(context.supabase, charger.country)).paymentMethods;
    const { data: row, error } = await context.supabase.from("charger_payment_methods").select("methods").eq("charger_id", data.chargerId).maybeSingle();
    if (error) throw new Error(error.message);
    return { methods: (row?.methods ?? []).filter(m => allowed.includes(m)), allowed };
  });

export const setChargerPaymentMethods = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ chargerId: z.string().uuid(), methods: z.array(z.string().min(1).max(60)).max(20) }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: charger, error: readError } = await context.supabase.from("chargers").select("host_id,country").eq("id", data.chargerId).single();
    if (readError || charger.host_id !== context.userId) throw new Error("Only the charger owner can change payment methods");
    const { loadCountrySettings } = await import("./countries.server");
    const allowed = (await loadCountrySettings(context.supabase, charger.country)).paymentMethods;
    const methods = [...new Set(data.methods)];
    if (methods.some(m => !allowed.includes(m))) throw new Error("Payment method not available in this country");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("charger_payment_methods").upsert({ charger_id: data.chargerId, methods, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    return { methods, allowed };
  });
