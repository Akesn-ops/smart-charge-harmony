import { createClient, type SupabaseClient } from "@supabase/supabase-js";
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

/** Safe country catalog for anyone, signed in or not; the RPC redacts operational values for anonymous callers. */
export async function fetchPublicCountries() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Country settings unavailable");
  const client = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      headers.set("apikey", key);
      return fetch(input, { ...init, headers });
    } },
  });
  // This read-only RPC exposes only the safe country catalog, never user data.
  const { data, error } = await client.rpc("country_catalog");
  if (error) throw new Error(error.message);
  return (data ?? []).map(row => CountrySchema.parse(row));
}
