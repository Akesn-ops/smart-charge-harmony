import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const CreateInput = z.object({
  charger_id: z.string().uuid(),
  start_at: z.string(),
  end_at: z.string(),
  estimated_kwh: z.number().positive(),
});

export const createReservation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => CreateInput.parse(raw))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: charger, error: cErr } = await supabase
      .from("chargers")
      .select("price_per_kwh,currency,is_available")
      .eq("id", data.charger_id)
      .single();
    if (cErr || !charger) throw new Error("Charger not found");
    const estimated_cost = Math.round(Number(charger.price_per_kwh) * data.estimated_kwh);
    const { data: res, error } = await supabase
      .from("reservations")
      .insert({
        driver_id: userId,
        charger_id: data.charger_id,
        start_at: data.start_at,
        end_at: data.end_at,
        estimated_kwh: data.estimated_kwh,
        estimated_cost,
        status: "confirmed",
      })
      .select("id,qr_token,status,estimated_cost")
      .single();
    if (error) throw new Error(error.message);
    return res;
  });

export const cancelReservation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("reservations")
      .update({ status: "cancelled" })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getReservation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: res, error } = await context.supabase
      .from("reservations")
      .select("*, chargers(id,name,address,city,country,latitude,longitude,connector,power_kw,price_per_kwh,currency,qr_code,host_id)")
      .eq("id", data.id)
      .single();
    if (error) throw new Error(error.message);
    return res;
  });

export const listMyReservations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("reservations")
      .select("*, chargers(name,city,country)")
      .eq("driver_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const listHostReservations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: chargerIds } = await context.supabase
      .from("chargers")
      .select("id")
      .eq("host_id", context.userId);
    const ids = (chargerIds ?? []).map((c) => c.id);
    if (ids.length === 0) return [];
    const { data, error } = await context.supabase
      .from("reservations")
      .select("*, chargers(name,city)")
      .in("charger_id", ids)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const checkInWithQr = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    z.object({ reservation_id: z.string().uuid(), charger_qr: z.string().min(1) }).parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: res, error: rErr } = await supabase
      .from("reservations")
      .select("id,driver_id,charger_id,status,chargers(qr_code)")
      .eq("id", data.reservation_id)
      .single();
    if (rErr || !res) throw new Error("Reservation not found");
    if (res.driver_id !== userId) throw new Error("Not your reservation");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const chargerQr = (res.chargers as any)?.qr_code as string | undefined;
    if (!chargerQr || chargerQr.trim().toLowerCase() !== data.charger_qr.trim().toLowerCase()) {
      throw new Error("Código QR no coincide con este cargador");
    }
    await supabase.from("reservations").update({ status: "checked_in" }).eq("id", res.id);
    const { data: session, error: sErr } = await supabase
      .from("charging_sessions")
      .insert({
        reservation_id: res.id,
        driver_id: userId,
        charger_id: res.charger_id,
        status: "active",
        started_at: new Date().toISOString(),
        currency: "CLP",
      })
      .select("id")
      .single();
    if (sErr) throw new Error(sErr.message);
    return { session_id: session.id };
  });
