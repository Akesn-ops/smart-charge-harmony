import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { METER_KWH_MAX, METER_KWH_MIN, roundMoney } from "@/lib/country";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: s, error } = await context.supabase
      .from("charging_sessions")
      .select("*, chargers(name,city,country,power_kw,price_per_kwh,currency,connector)")
      .eq("id", data.id)
      .single();
    if (error) throw new Error(error.message);
    return s;
  });

export const tickSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: s, error } = await supabase
      .from("charging_sessions")
      .select("id,driver_id,status,live_kwh,live_percent,started_at,chargers(power_kw,price_per_kwh)")
      .eq("id", data.id)
      .single();
    if (error || !s) throw new Error("Session not found");
    if (s.driver_id !== userId) throw new Error("Not authorized");
    if (s.status !== "active") return s;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const power = Number((s.chargers as any)?.power_kw ?? 22);
    const elapsedH = (Date.now() - new Date(s.started_at ?? Date.now()).getTime()) / 3_600_000;
    // Simulate 60% efficiency of nominal power
    const kwh = Math.min(80, Math.round(power * 0.6 * elapsedH * 10) / 10);
    const pct = Math.min(100, Math.round(20 + kwh * 1.2));
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("charging_sessions")
      .update({ live_kwh: kwh, live_percent: pct })
      .eq("id", s.id);
    return { ...s, live_kwh: kwh, live_percent: pct };
  });

export const stopSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: s, error } = await supabase
      .from("charging_sessions")
      .select("id,driver_id,status,chargers(host_id)")
      .eq("id", data.id)
      .single();
    if (error || !s) throw new Error("Session not found");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const hostId = (s.chargers as any)?.host_id as string | undefined;
    if (s.driver_id !== userId && hostId !== userId) throw new Error("Not authorized");
    if (s.status !== "active") return { ok: true };
    // The running estimate is never used for money; the host enters the real meter reading next.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: uErr } = await supabaseAdmin
      .from("charging_sessions")
      .update({ status: "stopped", ended_at: new Date().toISOString() })
      .eq("id", s.id);
    if (uErr) throw new Error(uErr.message);
    return { ok: true };
  });

async function loadForHost(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  id: string,
  userId: string,
) {
  const { data: s, error } = await supabase
    .from("charging_sessions")
    .select("id,status,charger_id,started_at,ended_at,chargers(host_id,price_per_kwh,country,power_kw)")
    .eq("id", id)
    .single();
  if (error || !s) throw new Error("Session not found");
  if (s.chargers?.host_id !== userId) throw new Error("Only the charger's host can do this");
  return s as { id: string; status: string; charger_id: string; started_at: string; ended_at: string | null; chargers: { host_id: string; price_per_kwh: number; country: string; power_kw: number } };
}

/** Host enters the kWh shown on their charger's display. The amount is computed from it. */
export const submitMeterReading = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        kwh: z
          .number()
          .min(METER_KWH_MIN)
          .max(METER_KWH_MAX)
          .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, "Use at most two decimals"),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    const s = await loadForHost(context.supabase, data.id, context.userId);
    if (s.status !== "stopped" && s.status !== "awaiting_payment") {
      throw new Error(s.status === "active" ? "Stop the session before entering the reading" : "This session is already settled");
    }
    const kwh = roundMoney(data.kwh);
    // Independent plausibility check: the reading cannot exceed the energy the
    // charger could physically deliver between start and stop (5% tolerance).
    const endMs = s.ended_at ? new Date(s.ended_at).getTime() : Date.now();
    const elapsedH = Math.max(0, (endMs - new Date(s.started_at).getTime()) / 3_600_000);
    const maxDeliverable = roundMoney(Number(s.chargers.power_kw) * elapsedH * 1.05);
    if (kwh > maxDeliverable) {
      throw new Error(`Reading exceeds what this charger can deliver in the session time (max ${maxDeliverable} kWh)`);
    }
    const cost = roundMoney(kwh * Number(s.chargers.price_per_kwh));
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("charging_sessions")
      .update({
        metered_kwh: kwh,
        metered_at: new Date().toISOString(),
        metered_by: context.userId,
        final_cost: cost,
        total_cost: cost,
        status: "awaiting_payment",
      })
      .eq("id", s.id)
      .in("status", ["stopped", "awaiting_payment"]);
    if (error) throw new Error(error.message);
    return { kwh, cost };
  });

/** Host confirms the driver paid them directly. Atomic in the database; no wallet moves. */
export const confirmOfflinePayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid(), method: z.string().min(1).max(60) }).parse(raw))
  .handler(async ({ data, context }) => {
    const s = await loadForHost(context.supabase, data.id, context.userId);
    const { loadCountrySettings } = await import("./countries.server");
    const country = await loadCountrySettings(context.supabase, s.chargers.country);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.method === "wallet") throw new Error("The driver must authorize wallet payment");
    const { data: result, error } = await supabaseAdmin.rpc("settle_session_method", {
      _session_id: data.id, _actor_id: context.userId, _method: data.method,
    });
    if (error) throw new Error(error.message);
    const r = result as { cost: number; fee: number; payout: number; currency: string };
    return { cost: Number(r.cost), fee: Number(r.fee), payout: Number(r.payout), currency: r.currency };
  });

/** Sessions on the host's chargers that still need the host: running, needing a reading, or awaiting payment. */
export const listHostOpenSessions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: ch, error: cErr } = await context.supabase.from("chargers").select("id").eq("host_id", context.userId);
    if (cErr) throw new Error(cErr.message);
    const ids = (ch ?? []).map((c) => c.id);
    if (!ids.length) return [];
    const { data, error } = await context.supabase
      .from("charging_sessions")
      .select("id,charger_id,status,started_at,ended_at,live_kwh,metered_kwh,final_cost,driver_id,chargers(name,price_per_kwh)")
      .in("charger_id", ids)
      .in("status", ["active", "stopped", "awaiting_payment"])
      .order("started_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    const { withHostDriverNames } = await import("@/lib/driver-names.server");
    return withHostDriverNames(data ?? []);
  });

export const listMySessions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("charging_sessions")
      .select("*, chargers(name,city)")
      .eq("driver_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const listHostEarnings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("wallet_transactions")
      .select("*")
      .eq("user_id", context.userId)
      .eq("kind", "credit")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    const { data: chargers, error: chargerError } = await context.supabase.from("chargers").select("id").eq("host_id", context.userId);
    if (chargerError) throw new Error(chargerError.message);
    const ids = (chargers ?? []).map(c => c.id);
    const sessions = ids.length ? await context.supabase.from("charging_sessions").select("id,payment_method").in("charger_id", ids) : { data: [], error: null };
    if (sessions.error) throw new Error(sessions.error.message);
    const methods = new Map((sessions.data ?? []).map(s => [s.id, s.payment_method]));
    return (data ?? []).map(t => ({ ...t, payment_method: t.session_id ? methods.get(t.session_id) ?? null : null }));
  });

export const paySessionWithWallet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: session, error: readError } = await context.supabase.from("charging_sessions").select("driver_id").eq("id", data.id).single();
    if (readError || session.driver_id !== context.userId) throw new Error("Only the driver can authorize wallet payment");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: result, error } = await supabaseAdmin.rpc("settle_session_method", { _session_id: data.id, _actor_id: context.userId, _method: "wallet" });
    if (error) throw new Error(error.message);
    return result;
  });

export const getWallet = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("wallets")
      .select("balance,currency")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ?? { balance: 0, currency: "USD" };
  });

export const listWalletTransactions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("wallet_transactions")
      .select("*")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return data ?? [];
  });
