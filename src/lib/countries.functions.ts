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
    const { data: before } = await supabaseAdmin.from("countries").select("secondary_currency").eq("code", data.code).maybeSingle();
    const oldRate = (before?.secondary_currency as { ratePerPrimary?: number } | null)?.ratePerPrimary ?? null;
    const rateChanged = (data.secondary_currency?.ratePerPrimary ?? null) !== oldRate;
    const row: Database["public"]["Tables"]["countries"]["Insert"] = rateChanged
      ? { ...data, secondary_rate_updated_at: new Date().toISOString(), secondary_rate_updated_by: context.userId }
      : data;
    const { error } = await supabaseAdmin.from("countries").upsert(row);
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

const SecondaryCurrency = z.object({ code: z.string(), ratePerPrimary: z.number().positive() });

/** Admin view of each country's secondary-currency exchange rate and who changed it last. */
export const listCurrencyRates = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: admin, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError || admin !== true) throw new Error("Not authorized");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("countries")
      .select("code,names,currency,secondary_currency,secondary_rate_updated_at,secondary_rate_updated_by")
      .order("code");
    if (error) throw new Error(error.message);
    const ids = [...new Set((data ?? []).flatMap(r => (r.secondary_rate_updated_by ? [r.secondary_rate_updated_by] : [])))];
    const names = new Map<string, string | null>();
    if (ids.length) {
      const { data: people, error: pErr } = await supabaseAdmin.from("profiles").select("id,full_name").in("id", ids);
      if (pErr) throw new Error(pErr.message);
      for (const p of people ?? []) names.set(p.id, p.full_name?.trim() || null);
    }
    return (data ?? []).map(r => {
      const sec = SecondaryCurrency.safeParse(r.secondary_currency);
      return {
        code: r.code,
        names: (r.names ?? {}) as Record<string, string>,
        currency: r.currency,
        secondary: sec.success ? sec.data : null,
        updatedAt: r.secondary_rate_updated_at,
        updatedBy: r.secondary_rate_updated_by ? (names.get(r.secondary_rate_updated_by) ?? null) : null,
      };
    });
  });

/** Sets the secondary-currency rate (units per one primary unit) and stamps who changed it. */
export const setCurrencyRate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ code: z.string().regex(/^[A-Z]{2}$/), ratePerPrimary: z.number().positive().max(1e9) }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: admin, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError || admin !== true) throw new Error("Not authorized");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error: readError } = await supabaseAdmin.from("countries").select("secondary_currency").eq("code", data.code).single();
    if (readError) throw new Error(readError.message);
    const current = SecondaryCurrency.safeParse(row.secondary_currency);
    if (!current.success) throw new Error("This country has no secondary currency");
    const { error } = await supabaseAdmin
      .from("countries")
      .update({
        secondary_currency: { code: current.data.code, ratePerPrimary: data.ratePerPrimary },
        secondary_rate_updated_at: new Date().toISOString(),
        secondary_rate_updated_by: context.userId,
      })
      .eq("code", data.code);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
