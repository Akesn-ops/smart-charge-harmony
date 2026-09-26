import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: s, error } = await context.supabase
      .from("charging_sessions")
      .select("*, chargers(name,city,power_kw,price_per_kwh,currency,connector)")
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
      .update({ live_kwh: kwh, live_percent: pct, kwh_delivered: kwh })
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
      .select("id,driver_id,live_kwh,chargers(price_per_kwh,currency)")
      .eq("id", data.id)
      .single();
    if (error || !s) throw new Error("Session not found");
    if (s.driver_id !== userId) throw new Error("Not authorized");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const price = Number((s.chargers as any)?.price_per_kwh ?? 0);
    const cost = Math.round(Number(s.live_kwh) * price);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: uErr } = await supabaseAdmin
      .from("charging_sessions")
      .update({ status: "stopped", ended_at: new Date().toISOString(), final_cost: cost, total_cost: cost })
      .eq("id", s.id);
    if (uErr) throw new Error(uErr.message);
    return { final_cost: cost };
  });

export const settleSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: s, error: sErr } = await supabase
      .from("charging_sessions")
      .select("id,driver_id,status,final_cost,total_cost,live_kwh,currency,charger_id,chargers(host_id,price_per_kwh)")
      .eq("id", data.id)
      .single();
    if (sErr || !s) throw new Error("Session not found");
    if (s.driver_id !== userId) throw new Error("Not authorized");
    if (s.status === "settled") throw new Error("Already settled");
    if (s.status !== "stopped") throw new Error("Session must be stopped before payment");

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const hostId = (s.chargers as any)?.host_id as string | undefined;
    if (!hostId) throw new Error("Charger has no host");
    const price = Number((s.chargers as any)?.price_per_kwh ?? 0);
    const cost = s.final_cost ?? s.total_cost ?? Math.round(Number(s.live_kwh) * price);
    const fee = Math.round(cost * 0.1);
    const payout = cost - fee;
    const currency = s.currency ?? "USD";

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: wallet, error: wErr } = await supabaseAdmin
      .from("wallets")
      .select("balance")
      .eq("user_id", userId)
      .maybeSingle();
    if (wErr) throw new Error(wErr.message);
    const balance = wallet?.balance ?? 0;
    if (balance < cost) throw new Error(`Insufficient funds: need ${cost}, have ${balance}`);

    // Debit driver
    const { error: debitErr } = await supabaseAdmin
      .from("wallets")
      .update({ balance: balance - cost, updated_at: new Date().toISOString() })
      .eq("user_id", userId);
    if (debitErr) throw new Error(debitErr.message);
    await supabaseAdmin.from("wallet_transactions").insert({
      user_id: userId,
      amount: -cost,
      currency,
      description: `Charging session ${s.id}`,
      kind: "debit",
    });

    // Credit host
    const { data: hostWallet, error: hErr } = await supabaseAdmin
      .from("wallets")
      .select("balance")
      .eq("user_id", hostId)
      .maybeSingle();
    if (hErr) throw new Error(hErr.message);
    if (hostWallet) {
      await supabaseAdmin
        .from("wallets")
        .update({ balance: hostWallet.balance + payout, updated_at: new Date().toISOString() })
        .eq("user_id", hostId);
    } else {
      await supabaseAdmin.from("wallets").insert({ user_id: hostId, balance: payout, currency });
    }
    await supabaseAdmin.from("wallet_transactions").insert({
      user_id: hostId,
      amount: payout,
      currency,
      description: `Payout session ${s.id} (fee 10%)`,
      kind: "credit",
    });

    // Record payment
    await supabaseAdmin.from("payments").insert({
      session_id: s.id,
      user_id: userId,
      amount: cost,
      currency,
      provider: "wallet_sim",
      status: "succeeded",
    });

    // Update session
    await supabaseAdmin
      .from("charging_sessions")
      .update({ status: "settled", total_cost: cost, ended_at: new Date().toISOString() })
      .eq("id", data.id);

    // Update reservation if any
    const { data: res } = await supabaseAdmin
      .from("charging_sessions")
      .select("reservation_id")
      .eq("id", data.id)
      .single();
    if (res?.reservation_id) {
      await supabaseAdmin.from("reservations").update({ status: "completed" }).eq("id", res.reservation_id);
    }

    // Bump charger stats
    const { data: charger } = await supabaseAdmin
      .from("chargers")
      .select("total_sessions")
      .eq("id", s.charger_id)
      .single();
    await supabaseAdmin
      .from("chargers")
      .update({ total_sessions: (charger?.total_sessions ?? 0) + 1 })
      .eq("id", s.charger_id);

    return { cost, fee, payout, currency };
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
    return data ?? [];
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
