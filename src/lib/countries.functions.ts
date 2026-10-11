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
const SUPPORTED_LANGUAGES = ["ar", "en", "fr", "es"] as const;

function isIanaZone(zone: string) {
  try { new Intl.DateTimeFormat("en", { timeZone: zone }); return true; } catch { return false; }
}

/** Fields an admin may edit per country; wallet, demo switches, cities and prices keep their own functions. */
export const CountrySettingsInput = z.object({
  code: z.string().regex(/^[A-Z]{2}$/),
  names: z.partialRecord(z.enum(SUPPORTED_LANGUAGES), z.string().trim().min(1).max(80)),
  languages: z.array(z.enum(SUPPORTED_LANGUAGES)).min(1).max(4),
  default_language: z.enum(SUPPORTED_LANGUAGES),
  currency: z.string().regex(/^[A-Z]{3}$/),
  secondary_currency: z.object({ code: z.string().regex(/^[A-Z]{3}$/), ratePerPrimary: z.number().positive().max(1e9) }).nullable(),
  time_zone: z.string().trim().min(1).max(64).refine(isIanaZone, "Invalid time zone"),
  support_whatsapp: z.string().regex(/^\d{6,15}$|^$/),
  payment_methods: z.array(z.string().trim().min(1).max(60)).max(20),
  map_center: z.tuple([z.number().min(-90).max(90), z.number().min(-180).max(180)]),
  map_zoom: z.number().min(0).max(20),
  search_bbox: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90), z.number().min(-180).max(180), z.number().min(-90).max(90)]),
  platform_fee_rate: z.number().min(0).max(1),
  demo_hide_threshold: z.number().int().min(0).max(10000),
  is_open: z.boolean(),
  confirm_open: z.boolean().optional(),
}).refine(c => c.languages.includes(c.default_language), "Default language must be offered")
  .refine(c => c.names.en !== undefined && c.languages.every(l => c.names[l] !== undefined), "Name required for each offered language and English")
  .refine(c => c.search_bbox[0] < c.search_bbox[2] && c.search_bbox[1] < c.search_bbox[3], "Invalid search bounding box");

/** Updates one existing country's editable settings. Never touches wallet, demo hiding, cities or prices. */
export const updateCountrySettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => CountrySettingsInput.parse(raw))
  .handler(async ({ data, context }) => {
    const { data: admin, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError || admin !== true) throw new Error("Not authorized");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: before, error: readError } = await supabaseAdmin.from("countries").select("is_open,secondary_currency").eq("code", data.code).maybeSingle();
    if (readError) throw new Error(readError.message);
    if (!before) throw new Error("Country not found");
    if (data.is_open && !before.is_open && data.confirm_open !== true) throw new Error("Opening a country must be confirmed");
    if (data.is_open && data.languages.includes("es")) throw new Error("Spanish translations must be added before opening this country");
    const oldRate = (before.secondary_currency as { ratePerPrimary?: number } | null)?.ratePerPrimary ?? null;
    const rateChanged = (data.secondary_currency?.ratePerPrimary ?? null) !== oldRate;
    const { confirm_open: _confirm, ...fields } = data;
    const { code, ...update } = fields;
    const { error } = await supabaseAdmin.from("countries").update({
      ...update,
      payment_methods: [...new Set(update.payment_methods)],
      ...(rateChanged ? { secondary_rate_updated_at: new Date().toISOString(), secondary_rate_updated_by: context.userId } : {}),
    }).eq("code", code);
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
