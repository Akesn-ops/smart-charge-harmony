import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z as countryZ } from "zod";

const VehicleInput = z.object({
  vehicle_make: z.string().max(60).optional(),
  vehicle_model: z.string().max(60).optional(),
  vehicle_battery_kwh: z.number().positive().optional(),
  vehicle_connector: z.enum(["type2", "ccs", "chademo", "nacs", "tesla", "schuko"]).optional(),
});

export const getProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("profiles")
      .select("*")
      .eq("id", context.userId)
      .single();
    if (error) throw new Error(error.message);
    return data;
  });

export const updateProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    z
      .object({
        full_name: z.string().max(120).optional(),
        preferred_language: z.enum(["en", "ar", "fr"]).optional(),
      })
      .merge(VehicleInput)
      .partial()
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { accountCountry } = await import("./countries.server");
    const settings = await accountCountry(context.supabase, context.userId, false);
    if (data.preferred_language && !settings.languages.includes(data.preferred_language)) throw new Error("Language not offered in this country");
    const { error } = await context.supabase
      .from("profiles")
      .update(data)
      .eq("id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const confirmCountry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => countryZ.object({ country: countryZ.string().regex(/^[A-Z]{2}$/) }).parse(raw))
  .handler(async ({ data, context }) => {
    const { loadCountrySettings } = await import("./countries.server");
    const settings = await loadCountrySettings(context.supabase, data.country);
    const { data: profile, error: readError } = await context.supabase.from("profiles").select("preferred_language").eq("id", context.userId).single();
    if (readError) throw new Error(readError.message);
    const preferred = settings.languages.includes(profile.preferred_language as "ar" | "en" | "fr" | "es") ? profile.preferred_language : settings.defaultLanguage;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("profiles").update({ country: settings.code, country_confirmed_at: new Date().toISOString(), preferred_language: preferred }).eq("id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
