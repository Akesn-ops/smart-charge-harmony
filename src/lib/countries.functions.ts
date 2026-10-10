import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { CountrySchema } from "./country-schema";
import type { Database } from "@/integrations/supabase/types";

export const getCountries = createServerFn({ method: "GET" }).handler(async () => {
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
});

export const getAccountCountries = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("countries").select("*").order("code");
    if (error) throw new Error(error.message);
    return (data ?? []).map(row => CountrySchema.parse(row));
  });

export const saveCountry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => CountrySchema.parse(raw))
  .handler(async ({ data, context }) => {
    const { data: admin, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError || admin !== true) throw new Error("Not authorized");
    if (data.is_open && data.languages.includes("es")) throw new Error("Spanish translations must be added before opening Chile");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("countries").upsert(data);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
export const setCountryWallet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ code: z.string().regex(/^[A-Z]{2}$/), enabled: z.boolean() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: admin, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError || admin !== true) throw new Error("Not authorized");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("countries").update({ wallet_enabled: data.enabled }).eq("code", data.code);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
export const setCountryDemo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ code: z.string().regex(/^[A-Z]{2}$/), hidden: z.boolean(), threshold: z.number().int().min(0).max(10000) }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: admin, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError || admin !== true) throw new Error("Not authorized");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("countries").update({ demo_hidden: data.hidden, demo_hide_threshold: data.threshold }).eq("code", data.code);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
