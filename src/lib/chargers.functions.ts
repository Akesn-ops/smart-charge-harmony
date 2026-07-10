import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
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
