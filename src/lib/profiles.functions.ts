import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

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
        country: z.string().length(2).optional(),
      })
      .merge(VehicleInput)
      .partial()
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("profiles")
      .update(data)
      .eq("id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
