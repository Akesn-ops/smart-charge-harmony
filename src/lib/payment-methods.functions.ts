// TEMPORARY (pilot): accepted payment methods. Remove with the in-app wallet.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Methods accepted by the host of a charger (any signed-in user, like the price). */
export const getChargerPaymentMethods = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ chargerId: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: c } = await context.supabase.from("chargers").select("host_id,country").eq("id", data.chargerId).maybeSingle();
    let hostId = c?.host_id ?? null;
    let country = c?.country ?? null;
    if (!c) {
      // Driver of a session may no longer see the charger row via RLS edge cases; fall back via an owned session.
      const { data: s } = await context.supabase.from("charging_sessions").select("id").eq("charger_id", data.chargerId).limit(1).maybeSingle();
      if (!s) return { methods: [] as string[] };
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: c2 } = await supabaseAdmin.from("chargers").select("host_id,country").eq("id", data.chargerId).maybeSingle();
      hostId = c2?.host_id ?? null;
      country = c2?.country ?? null;
    }
    if (!hostId) return { methods: [] as string[] };
    const { data: row } = await context.supabase.from("host_payment_methods").select("methods").eq("host_id", hostId).maybeSingle();
    if (!country) return { methods: [] as string[] };
    const { loadCountrySettings } = await import("./countries.server");
    const allowed = (await loadCountrySettings(context.supabase, country)).paymentMethods;
    return { methods: (row?.methods ?? []).filter((m) => allowed.includes(m)) };
  });

export const getMyPaymentMethods = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.from("host_payment_methods").select("methods").eq("host_id", context.userId).maybeSingle();
    return { methods: data?.methods ?? [] };
  });

export const setMyPaymentMethods = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ methods: z.array(z.string()).max(20) }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: isHost } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "host" });
    if (!isHost) throw new Error("Only hosts can set payment methods");
    const { accountCountry } = await import("./countries.server");
    const allowed = (await accountCountry(context.supabase, context.userId)).paymentMethods;
    const methods = [...new Set(data.methods)].filter((m) => allowed.includes(m));
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("host_payment_methods")
      .upsert({ host_id: context.userId, methods, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    return { methods };
  });
