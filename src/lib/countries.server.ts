import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { CountrySchema } from "./country-schema";
import { countrySettings } from "./country";

export async function loadCountrySettings(client: SupabaseClient<Database>, code: string) {
  const { data, error } = await client.from("countries").select("*").eq("code", code).single();
  if (error) throw new Error(error.message);
  return countrySettings(CountrySchema.parse(data));
}

export async function accountCountry(client: SupabaseClient<Database>, userId: string, requireOpen = true) {
  const { data, error } = await client.from("profiles").select("country,country_confirmed_at").eq("id", userId).single();
  if (error) throw new Error(error.message);
  const settings = await loadCountrySettings(client, data.country ?? "LB");
  if (requireOpen && (!settings.isOpen || !data.country_confirmed_at)) throw new Error("country_confirmation_required");
  return settings;
}