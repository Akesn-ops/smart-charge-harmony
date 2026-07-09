import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export const listPublicChargers = createServerFn({ method: "GET" }).handler(async () => {
  const supabase = createClient<Database>(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    { auth: { storage: undefined, persistSession: false, autoRefreshToken: false } },
  );
  const { data, error } = await supabase
    .from("chargers")
    .select("id,name,description,address,city,country,latitude,longitude,connector,power_kw,price_per_kwh,currency,visibility,is_available,rating,total_sessions")
    .eq("visibility", "public")
    .order("rating", { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return data ?? [];
});
