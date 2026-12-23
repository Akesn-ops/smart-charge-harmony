import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { inScope, requireAdmin, restrictToScope } from "@/lib/admin-scope";
import { MP_OAUTH_CALLBACK_PATH, MP_WEBHOOK_PATH, buildAuthorizationUrl, marketplaceFee, mpSupportsCountry } from "@/lib/mercadopago";
import { createPreference, mpConfig, sellerToken } from "@/lib/mercadopago.server";
import { priceStep } from "@/lib/price-step";

/* eslint-disable @typescript-eslint/no-explicit-any */

function siteOrigin(): string {
  const url = getRequest()?.url;
  if (!url) throw new Error("No request");
  return new URL(url).origin;
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // The Mercado Pago tables are server-only and not in the generated client types yet.
  return supabaseAdmin as any;
}

async function myCountry(supabase: any, userId: string): Promise<string | null> {
  const { data } = await supabase.from("profiles").select("country").eq("id", userId).maybeSingle();
  return (data?.country as string | undefined) ?? null;
}

/** Whether Mercado Pago can be used in the host's country, and whether the host has connected it. */
export const mpHostStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const country = await myCountry(context.supabase, context.userId);
    const cfg = mpSupportsCountry(country) ? mpConfig(country) : null;
    if (!cfg) return { available: false, connected: false, test: true };
    const db = await admin();
    const { data, error } = await db.from("mp_seller_accounts").select("user_id").eq("user_id", context.userId).eq("country", cfg.country).maybeSingle();
    if (error) return { available: false, connected: false, test: !cfg.live };
    return { available: true, connected: !!data, test: !cfg.live };
  });

/** Starts the host's Mercado Pago connection; returns the page where they authorise Wasla. */
export const mpConnectStart = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: isHost } = await supabase.rpc("has_role", { _user_id: userId, _role: "host" });
    if (!isHost) throw new Error("Not authorized");
    const country = await myCountry(supabase, userId);
    const cfg = mpSupportsCountry(country) ? mpConfig(country) : null;
    if (!cfg) throw new Error("Payments are not available in your country yet");
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    const state = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    const db = await admin();
    const { error } = await db.from("mp_oauth_states").insert({ state, user_id: userId, country: cfg.country });
    if (error) throw new Error(error.message);
    return { url: buildAuthorizationUrl({ country: cfg.country, clientId: cfg.clientId, state, redirectUri: `${siteOrigin()}${MP_OAUTH_CALLBACK_PATH}` }) };
  });

export const mpDisconnect = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    const { error } = await db.from("mp_seller_accounts").delete().eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Admin test bench: chargers whose host has connected Mercado Pago, and the latest test payments. */
export const mpAdminTestBench = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const scope = await requireAdmin(context.supabase, context.userId);
    const db = await admin();
    const accounts = await db.from("mp_seller_accounts").select("user_id,country,live_mode");
    if (accounts.error) return { ready: false, chargers: [], payments: [] };
    const hosts = (accounts.data as { user_id: string; country: string }[]).filter((a) => inScope(scope, a.country) && mpConfig(a.country));
    const hostIds = [...new Set(hosts.map((h) => h.user_id))];
    const chargers = hostIds.length
      ? await restrictToScope(db.from("chargers").select("id,name,country,currency,host_id").in("host_id", hostIds).order("name"), scope)
      : { data: [] };
    const payments = await restrictToScope(
      db.from("mp_payments").select("id,country,amount,marketplace_fee,currency,status,created_at,charger_id").order("created_at", { ascending: false }).limit(10),
      scope,
    );
    return { ready: true, chargers: (chargers.data ?? []) as { id: string; name: string; country: string; currency: string }[], payments: (payments.data ?? []) as any[] };
  });

/** Creates a test charge on a connected host's charger and returns the Mercado Pago checkout link. */
export const mpAdminTestCharge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    z.object({ chargerId: z.string().uuid(), amount: z.number().positive().max(10_000_000), feePercent: z.number().min(0).max(50) }).parse(raw),
  )
  .handler(async ({ data, context }) => {
    const scope = await requireAdmin(context.supabase, context.userId);
    const db = await admin();
    const { data: charger, error } = await db.from("chargers").select("id,name,country,currency,host_id").eq("id", data.chargerId).maybeSingle();
    if (error || !charger) throw new Error("Charger not found");
    if (!inScope(scope, charger.country)) throw new Error("Not authorized");
    const cfg = mpConfig(charger.country);
    if (!cfg) throw new Error("Payments are not configured for this country");
    // Real charges need the driver flow and an approved commission; this bench is for test mode only.
    if (cfg.live) throw new Error("Test charges are only allowed in test mode");
    const step = priceStep(charger.currency);
    const amount = Math.round(data.amount / step) * step;
    const fee = marketplaceFee(amount, data.feePercent / 100, step);
    const token = await sellerToken(db, cfg, charger.host_id);
    const { data: row, error: insertError } = await db
      .from("mp_payments")
      .insert({ country: charger.country, charger_id: charger.id, seller_id: charger.host_id, created_by: context.userId, amount, marketplace_fee: fee, currency: charger.currency, live_mode: false })
      .select("id")
      .single();
    if (insertError) throw new Error(insertError.message);
    const origin = siteOrigin();
    const pref = await createPreference(token, {
      title: charger.name,
      amount,
      currency: charger.currency,
      fee,
      reference: row.id,
      notificationUrl: `${origin}${MP_WEBHOOK_PATH}?country=${cfg.country}`,
      backUrl: `${origin}/admin/settings?mp_test=${row.id}`,
    });
    await db.from("mp_payments").update({ preference_id: pref.id, updated_at: new Date().toISOString() }).eq("id", row.id);
    return { url: pref.init_point, sandboxUrl: pref.sandbox_init_point ?? null, amount, fee };
  });
