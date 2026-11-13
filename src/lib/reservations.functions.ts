import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { roundMoney } from "@/lib/country";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const CreateInput = z.object({
  charger_id: z.string().uuid(),
  start_at: z.string(),
  end_at: z.string(),
  estimated_kwh: z.number().positive(),
});

const BLOCKING_STATUSES = ["pending", "confirmed", "checked_in", "in_progress"];

export const createReservation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => CreateInput.parse(raw))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { accountCountry, loadCountrySettings } = await import("./countries.server");
    await accountCountry(supabase, userId);
    const { data: charger, error: cErr } = await supabase
      .from("chargers")
      .select("price_per_kwh,currency,is_available,country")
      .eq("id", data.charger_id)
      .single();
    if (cErr || !charger) throw new Error("Charger not found");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // is_demo has no browser grant; read it server-side for the charger the driver can already see.
    const { data: demo, error: dErr } = await supabaseAdmin.from("chargers").select("is_demo").eq("id", data.charger_id).single();
    if (dErr) throw new Error(dErr.message);
    if (demo.is_demo) throw new Error("This is an example charger and cannot be booked.");
    // Drivers may book in any open country, not only their account country.
    if (!(await loadCountrySettings(supabase, charger.country)).isOpen) throw new Error("This charger is in a country we do not cover yet");
    if (!charger.is_available) throw new Error("Charger is not available for new reservations");
    // Same rule as the database guard: the booking must fit one opening range on one local day.
    const { loadChargerHours } = await import("./charger-hours.server");
    const { fitsHours } = await import("./opening-hours");
    const start = new Date(data.start_at);
    const end = new Date(data.end_at);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) throw new Error("End time must be after start time");
    if (!fitsHours(await loadChargerHours(data.charger_id, charger.country), start, end)) throw new Error("charger_closed");

    const { data: overlapping, error: oErr } = await supabase
      .from("reservations")
      .select("id")
      .eq("charger_id", data.charger_id)
      .in("status", BLOCKING_STATUSES)
      .lt("start_at", data.end_at)
      .gt("end_at", data.start_at);
    if (oErr) throw new Error(oErr.message);
    if ((overlapping ?? []).length > 0) throw new Error("Selected time slot overlaps with an existing reservation");

    const estimated_cost = roundMoney(Number(charger.price_per_kwh) * data.estimated_kwh);
    const { data: res, error } = await supabaseAdmin
      .from("reservations")
      .insert({
        driver_id: userId,
        charger_id: data.charger_id,
        start_at: data.start_at,
        end_at: data.end_at,
        estimated_kwh: data.estimated_kwh,
        estimated_cost,
        status: "pending",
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
    const { supabase, userId } = context;
    const { data: res, error: rErr } = await supabase
      .from("reservations")
      .select("id,driver_id,status,chargers(host_id)")
      .eq("id", data.id)
      .single();
    if (rErr || !res) throw new Error("Reservation not found");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const hostId = (res.chargers as any)?.host_id as string | undefined;
    if (res.driver_id !== userId && hostId !== userId) throw new Error("Not authorized to cancel this reservation");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("reservations").update({ status: "cancelled", cancelled_by: userId }).eq("id", res.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getReservation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: res, error } = await context.supabase
      .from("reservations")
      .select("*, chargers(id,name,address,city,country,latitude,longitude,connector,power_kw,price_per_kwh,currency,host_id)")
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
      .select("*, chargers(name,city,country,latitude,longitude)")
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
    const { withHostDriverNames } = await import("@/lib/driver-names.server");
    return withHostDriverNames(data ?? []);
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
      .select("id,driver_id,charger_id,status")
      .eq("id", data.reservation_id)
      .single();
    if (rErr || !res) throw new Error("Reservation not found");
    if (res.driver_id !== userId) throw new Error("Not your reservation");
    if (res.status !== "confirmed") throw new Error("Reservation must be confirmed before check-in");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: qrRow } = await supabaseAdmin.from("chargers").select("qr_code").eq("id", res.charger_id).single();
    const chargerQr = qrRow?.qr_code;
    if (!chargerQr || chargerQr.trim().toLowerCase() !== data.charger_qr.trim().toLowerCase()) {
      throw new Error("QR code does not match this charger");
    }
    const { error: ciErr } = await supabaseAdmin.from("reservations").update({ status: "checked_in" }).eq("id", res.id);
    if (ciErr) throw new Error(ciErr.message);
    const { data: session, error: sErr } = await supabaseAdmin
      .from("charging_sessions")
      .insert({
        reservation_id: res.id,
        driver_id: userId,
        charger_id: res.charger_id,
        status: "active",
        started_at: new Date().toISOString(),
        currency: "USD",
      })
      .select("id")
      .single();
    if (sErr) throw new Error(sErr.message);
    return { session_id: session.id };
  });

export const confirmReservation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: res, error } = await supabase
      .from("reservations")
      .select("id,status,charger_id,start_at,end_at,chargers(host_id)")
      .eq("id", data.id)
      .single();
    if (error || !res) throw new Error("Reservation not found");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const hostId = (res.chargers as any)?.host_id as string | undefined;
    if (hostId !== userId) throw new Error("Only the host can confirm this reservation");
    if (res.status !== "pending") throw new Error("Reservation is not pending");

    const { data: overlapping, error: oErr } = await supabase
      .from("reservations")
      .select("id")
      .eq("charger_id", res.charger_id)
      .in("status", ["confirmed", "checked_in", "in_progress"])
      .neq("id", res.id)
      .lt("start_at", res.end_at)
      .gt("end_at", res.start_at);
    if (oErr) throw new Error(oErr.message);
    if ((overlapping ?? []).length > 0) throw new Error("Time slot overlaps with another confirmed reservation");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: uErr } = await supabaseAdmin.from("reservations").update({ status: "confirmed" }).eq("id", data.id);
    if (uErr) throw new Error(uErr.message);
    return { ok: true };
  });

export const rejectReservation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: res, error } = await supabase
      .from("reservations")
      .select("id,status,chargers(host_id)")
      .eq("id", data.id)
      .single();
    if (error || !res) throw new Error("Reservation not found");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const hostId = (res.chargers as any)?.host_id as string | undefined;
    if (hostId !== userId) throw new Error("Only the host can reject this reservation");
    if (res.status !== "pending" && res.status !== "confirmed") throw new Error("Reservation cannot be rejected");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: uErr } = await supabaseAdmin.from("reservations").update({ status: "rejected" }).eq("id", data.id);
    if (uErr) throw new Error(uErr.message);
    return { ok: true };
  });

export const markNoShow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: res, error } = await supabase
      .from("reservations")
      .select("id,status,end_at,chargers(host_id)")
      .eq("id", data.id)
      .single();
    if (error || !res) throw new Error("Reservation not found");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const hostId = (res.chargers as any)?.host_id as string | undefined;
    if (hostId !== userId) throw new Error("Only the host can mark no-show");
    if (res.status !== "confirmed") throw new Error("Reservation must be confirmed");
    if (new Date(res.end_at) > new Date()) throw new Error("Cannot mark no-show before reservation end time");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: uErr } = await supabaseAdmin.from("reservations").update({ status: "no_show" }).eq("id", data.id);
    if (uErr) throw new Error(uErr.message);
    return { ok: true };
  });
