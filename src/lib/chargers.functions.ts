import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

function publicClient() {
  return createClient<Database>(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    { auth: { storage: undefined, persistSession: false, autoRefreshToken: false } },
  );
}

export const listPublicChargers = createServerFn({ method: "GET" }).handler(async () => {
  const supabase = publicClient();
  const { data, error } = await supabase
    .from("chargers")
    .select("id,name,description,address,city,country,latitude,longitude,connector,power_kw,price_per_kwh,currency,visibility,is_available,rating,total_sessions")
    .eq("visibility", "public")
    .eq("is_available", true)
    .order("rating", { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return data ?? [];
});

export const getPublicCharger = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data }) => {
    const supabase = publicClient();
    const { data: c, error } = await supabase
      .from("chargers")
      .select("id,name,description,address,city,country,latitude,longitude,connector,power_kw,price_per_kwh,currency,is_available,rating,total_sessions,photo_url")
      .eq("id", data.id)
      .eq("visibility", "public")
      .single();
    if (error) throw new Error(error.message);
    return c;
  });

export const toggleFavorite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ charger_id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: existing } = await supabase
      .from("favorites")
      .select("charger_id")
      .eq("driver_id", userId)
      .eq("charger_id", data.charger_id)
      .maybeSingle();
    if (existing) {
      const { error } = await supabase
        .from("favorites")
        .delete()
        .eq("driver_id", userId)
        .eq("charger_id", data.charger_id);
      if (error) throw new Error(error.message);
      return { isFavorite: false };
    }
    const { error } = await supabase.from("favorites").insert({ driver_id: userId, charger_id: data.charger_id });
    if (error) throw new Error(error.message);
    return { isFavorite: true };
  });

export const listFavorites = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("favorites")
      .select("charger_id")
      .eq("driver_id", context.userId);
    if (error) throw new Error(error.message);
    return (data ?? []).map((d) => d.charger_id);
  });

export const createCharger = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    z
      .object({
        name: z.string().min(1).max(120),
        description: z.string().max(500),
        address: z.string().min(1).max(200),
        city: z.string().min(1).max(100),
        country: z.string().length(2),
        latitude: z.number(),
        longitude: z.number(),
        connector: z.enum(["type2", "ccs", "chademo", "nacs", "tesla", "schuko"]),
        power_kw: z.number().positive(),
        price_per_kwh: z.number().positive(),
        currency: z.string().length(3),
        visibility: z.enum(["public", "community", "private"]),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: inserted, error } = await supabase
      .from("chargers")
      .insert({ ...data, host_id: userId })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return inserted;
  });

export const toggleChargerAvailability = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid(), is_available: z.boolean() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: charger, error: cErr } = await supabase
      .from("chargers")
      .select("id,host_id,is_available")
      .eq("id", data.id)
      .single();
    if (cErr || !charger) throw new Error("Charger not found");
    if (charger.host_id !== userId) throw new Error("Only the host can change availability");
    const { error } = await supabase.from("chargers").update({ is_available: data.is_available }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { is_available: data.is_available };
  });

const HOST_CHARGER_COLUMNS =
  "id,host_id,name,description,address,city,country,latitude,longitude,connector,power_kw,price_per_kwh,currency,visibility,is_available,photo_url,rating,total_sessions,created_at,updated_at";

export const getHostChargers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("chargers")
      .select(HOST_CHARGER_COLUMNS)
      .eq("host_id", context.userId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const getHostChargerQr = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: c, error } = await supabaseAdmin
      .from("chargers")
      .select("id,name,city,qr_code,host_id")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!c || c.host_id !== context.userId) throw new Error("Not your charger");
    return { id: c.id, name: c.name, city: c.city, qr_code: c.qr_code };
  });
