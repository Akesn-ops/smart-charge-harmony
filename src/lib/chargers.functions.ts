import { createServerFn } from "@tanstack/react-start";
import { inScope, requireAdmin, restrictToScope } from "./admin-scope";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { withinCountry, type CountrySettings } from "./country";

export const listPublicChargers = createServerFn({ method: "GET" }).handler(async () => {
  const { publicChargerScope, demoFilter, withHours } = await import("./public-chargers.server");
  const scope = await publicChargerScope();
  // is_demo has no browser grant, so public reads run server-side with explicit public filters.
  const { supabaseAdmin: supabase } = await import("@/integrations/supabase/client.server");
  let query = supabase
    .from("chargers")
    .select("id,name,description,address,city,country,latitude,longitude,connector,power_kw,price_per_kwh,currency,visibility,is_available,rating,total_sessions,approval_status,photo_url,is_demo,charger_hours(weekday,opens,closes),charger_closures(closed_on)")
    .eq("visibility", "public")
    .eq("approval_status", "approved")
    .in("country", scope.openCountries);
  const hideDemo = demoFilter(scope);
  if (hideDemo) query = query.or(hideDemo);
  const { data, error } = await query.order("rating", { ascending: false }).limit(500);
  if (error) throw new Error(error.message);
  return signPhotos(withHours(data ?? [], scope));
});

export const getPublicCharger = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data }) => {
    const { publicChargerScope, demoFilter, withHours } = await import("./public-chargers.server");
    const scope = await publicChargerScope();
    // is_demo has no browser grant, so public reads run server-side with explicit public filters.
  const { supabaseAdmin: supabase } = await import("@/integrations/supabase/client.server");
    let query = supabase
      .from("chargers")
      .select("id,name,description,address,city,country,latitude,longitude,connector,power_kw,price_per_kwh,currency,is_available,rating,total_sessions,photo_url,approval_status,is_demo,charger_hours(weekday,opens,closes),charger_closures(closed_on)")
      .eq("id", data.id)
      .eq("visibility", "public")
      .eq("approval_status", "approved")
      .in("country", scope.openCountries);
    const hideDemo = demoFilter(scope);
    if (hideDemo) query = query.or(hideDemo);
    const { data: c, error } = await query.single();
    if (error) throw new Error(error.message);
    return (await signPhotos(withHours([c], scope)))[0]!;
  });

/** Link-preview projection: only name, area, power and price; no host, address, photos or QR data. */
export const getChargerPreview = createServerFn({ method: "GET" })
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data }) => {
    const { publicChargerScope, demoFilter } = await import("./public-chargers.server");
    const scope = await publicChargerScope();
    const { supabaseAdmin: supabase } = await import("@/integrations/supabase/client.server");
    let query = supabase
      .from("chargers")
      .select("id,name,city,power_kw,price_per_kwh,currency")
      .eq("id", data.id)
      .eq("visibility", "public")
      .eq("approval_status", "approved")
      .in("country", scope.openCountries);
    const hideDemo = demoFilter(scope);
    if (hideDemo) query = query.or(hideDemo);
    const { data: c, error } = await query.maybeSingle();
    if (error) throw new Error(error.message);
    if (!c) return null;
    return { id: c.id, name: c.name, area: c.city, power_kw: Number(c.power_kw), price_per_kwh: Number(c.price_per_kwh), currency: c.currency };
  });

export const toggleFavorite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ charger_id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: existing } = await supabase
      .from("favorites")
      .select("charger_id")
      .eq("driver_id", userId)
      .eq("charger_id", data.charger_id)
      .maybeSingle();
    if (existing) {
      const { error } = await supabase
        .from("favorites")
        .delete()
        .eq("driver_id", userId)
        .eq("charger_id", data.charger_id);
      if (error) throw new Error(error.message);
      return { isFavorite: false };
    }
    const { error } = await supabase.from("favorites").insert({ driver_id: userId, charger_id: data.charger_id });
    if (error) throw new Error(error.message);
    return { isFavorite: true };
  });

export const listFavorites = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("favorites")
      .select("charger_id")
      .eq("driver_id", context.userId);
    if (error) throw new Error(error.message);
    return (data ?? []).map((d) => d.charger_id);
  });

export const createCharger = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    z
      .object({
        name: z.string().min(1).max(120),
        description: z.string().max(500),
        address: z.string().min(1).max(200),
        city: z.string().min(1).max(100),
        country: z.string().length(2),
        latitude: z.number(),
        longitude: z.number(),
        connector: z.enum(["type2", "ccs", "chademo", "nacs", "tesla", "schuko"]),
        power_kw: z.number().positive(),
        price_per_kwh: z.number().positive(),
        currency: z.string().length(3),
        visibility: z.enum(["public", "community", "private"]),
        photo_path: z.string().min(1).max(300),
        plate_photo_path: z.string().min(1).max(300),
        power_photo_path: z.string().min(1).max(300).nullable(),
      })
      .parse(raw),
  )
  .handler(async ({ data: input, context }) => {
    const { supabase, userId } = context;
    const { photo_path, plate_photo_path, power_photo_path, ...data } = input;
    if (!photo_path.startsWith(`${userId}/`)) throw new Error("Upload a photo of the charger first.");
    // Remote approval needs the label plate; check the uploads before anything is created.
    const { assertOwnUpload } = await import("./photo-upload.server");
    await assertOwnUpload(userId, plate_photo_path);
    if (power_photo_path) await assertOwnUpload(userId, power_photo_path);
    const { accountCountry } = await import("./countries.server");
    const country = await accountCountry(supabase, userId);
    // Hosting is earned atomically by the successful charger insert, not by choosing a mode.
    data.country = country.code;
    data.currency = country.currency;
    assertRealPosition(data.latitude, data.longitude, country);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: inserted, error } = await supabaseAdmin
      .from("chargers")
      .insert({ ...data, photo_url: photo_path, host_id: userId })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    const { error: checkError } = await supabaseAdmin.from("charger_checks").insert({
      charger_id: inserted.id,
      plate_photo_path,
      power_photo_path,
    });
    if (checkError) throw new Error(checkError.message);
    return inserted;
  });

/** Replace each private photo path with a short-lived signed URL (bucket stays private). */
async function signPhotos<T extends { photo_url?: string | null }>(rows: T[]): Promise<T[]> {
  const paths = rows.map((r) => r.photo_url).filter((p): p is string => !!p && !/^https?:\/\//.test(p));
  if (!paths.length) return rows;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.storage.from("charger-photos").createSignedUrls([...new Set(paths)], 3600);
  const map = new Map((data ?? []).map((d) => [d.path, d.signedUrl]));
  return rows.map((r) =>
    r.photo_url && !/^https?:\/\//.test(r.photo_url) ? { ...r, photo_url: map.get(r.photo_url) ?? null } : r,
  );
}

function assertRealPosition(lat: number, lng: number, country: CountrySettings) {
  if (!country.isOpen || !withinCountry(lat, lng, country)) throw new Error(`The charger position must be inside an open country: ${country.name}.`);
  if (country.cities.some(({ coords: [a, b] }) => Math.abs(a - lat) < 0.0014 && Math.abs(b - lng) < 0.0016)) throw new Error("This is the plain city centre. Place the pin on the charger's exact spot.");
}

export const getHostChargerLocation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: c, error } = await context.supabase
      .from("chargers")
      .select("id,host_id,name,description,address,city,country,latitude,longitude,connector,power_kw,price_per_kwh,currency,approval_status,rejection_reason,photo_url")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!c || c.host_id !== context.userId) throw new Error("Not authorized");
    const [signed] = await signPhotos([c]);
    return { approval_status: c.approval_status, rejection_reason: c.rejection_reason, photo_url: signed!.photo_url, id: c.id, name: c.name, description: c.description, address: c.address, city: c.city, country: c.country, latitude: Number(c.latitude), longitude: Number(c.longitude), connector: c.connector, power_kw: Number(c.power_kw), price_per_kwh: Number(c.price_per_kwh), currency: c.currency };
  });

export const updateChargerLocation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        address: z.string().trim().min(1).max(200),
        latitude: z.number(),
        longitude: z.number(),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { data: c, error: cErr } = await context.supabase
      .from("chargers")
      .select("id,host_id,country")
      .eq("id", data.id)
      .maybeSingle();
    if (cErr) throw new Error(cErr.message);
    if (!c || c.host_id !== context.userId) throw new Error("Not authorized");
    const { loadCountrySettings } = await import("./countries.server");
    assertRealPosition(data.latitude, data.longitude, await loadCountrySettings(context.supabase, c.country));
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("chargers")
      .update({ address: data.address, latitude: data.latitude, longitude: data.longitude })
      .eq("id", data.id)
      .eq("host_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Owner edits a charger's basic fields (same limits as the new-charger form). */
export const updateChargerBasics = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        name: z.string().min(1).max(120),
        description: z.string().max(500),
        connector: z.enum(["type2", "ccs", "chademo", "nacs", "tesla", "schuko"]),
        power_kw: z.number().positive(),
        price_per_kwh: z.number().positive(),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { data: c, error: cErr } = await context.supabase
      .from("chargers")
      .select("id,host_id")
      .eq("id", data.id)
      .maybeSingle();
    if (cErr) throw new Error(cErr.message);
    if (!c || c.host_id !== context.userId) throw new Error("Not authorized");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("chargers")
      .update({ name: data.name, description: data.description, connector: data.connector, power_kw: data.power_kw, price_per_kwh: data.price_per_kwh })
      .eq("id", data.id)
      .eq("host_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const toggleChargerAvailability = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid(), is_available: z.boolean() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: charger, error: cErr } = await supabase
      .from("chargers")
      .select("id,host_id,is_available")
      .eq("id", data.id)
      .single();
    if (cErr || !charger) throw new Error("Charger not found");
    if (charger.host_id !== userId) throw new Error("Only the host can change availability");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("chargers").update({ is_available: data.is_available }).eq("id", data.id).eq("host_id", userId);
    if (error) throw new Error(error.message);
    return { is_available: data.is_available };
  });

const HOST_CHARGER_COLUMNS =
  "id,host_id,name,description,address,city,country,latitude,longitude,connector,power_kw,price_per_kwh,currency,visibility,is_available,photo_url,rating,total_sessions,created_at,updated_at,approval_status,rejection_reason";

export const getHostChargers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("chargers")
      .select(HOST_CHARGER_COLUMNS)
      .eq("host_id", context.userId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return signPhotos(data ?? []);
  });

export const getHostChargerQr = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: c, error } = await supabaseAdmin
      .from("chargers")
      .select("id,name,city,qr_code,host_id")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!c || c.host_id !== context.userId) throw new Error("Not your charger");
    return { id: c.id, name: c.name, city: c.city, qr_code: c.qr_code };
  });

/** Real month-to-date figures for the signed-in host. Null means "no data yet". */
export const getHostStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const since = monthStart.toISOString();

    const { data: chargers, error: cErr } = await supabase
      .from("chargers")
      .select("id,rating,is_available")
      .eq("host_id", userId);
    if (cErr) throw new Error(cErr.message);
    const ids = (chargers ?? []).map((c) => c.id);

    const { data: tx, error: tErr } = await supabase
      .from("wallet_transactions")
      .select("amount")
      .eq("user_id", userId)
      .eq("kind", "credit")
      .like("description", "Payout session%")
      .gte("created_at", since);
    if (tErr) throw new Error(tErr.message);
    const revenue = (tx ?? []).reduce((s, t) => s + Number(t.amount), 0);

    let sessions = 0;
    let reservedHours = 0;
    if (ids.length) {
      const { count, error: sErr } = await supabase
        .from("charging_sessions")
        .select("id", { count: "exact", head: true })
        .in("charger_id", ids)
        .gte("started_at", since);
      if (sErr) throw new Error(sErr.message);
      sessions = count ?? 0;

      const { data: res, error: rErr } = await supabase
        .from("reservations")
        .select("start_at,end_at")
        .in("charger_id", ids)
        .in("status", ["confirmed", "completed"])
        .gte("start_at", since);
      if (rErr) throw new Error(rErr.message);
      for (const r of res ?? []) {
        const h = (new Date(r.end_at).getTime() - new Date(r.start_at).getTime()) / 3_600_000;
        if (h > 0) reservedHours += h;
      }
    }

    const rated = (chargers ?? []).filter((c) => Number(c.rating ?? 0) > 0);
    const avgRating = rated.length ? rated.reduce((s, c) => s + Number(c.rating), 0) / rated.length : null;

    const availableChargers = (chargers ?? []).filter((c) => c.is_available).length;
    const hoursElapsed = (now.getTime() - monthStart.getTime()) / 3_600_000;
    const availableHours = availableChargers * hoursElapsed;
    const occupancy = availableHours > 0 && reservedHours > 0 ? Math.min(100, (reservedHours / availableHours) * 100) : null;

    return {
      revenue: revenue > 0 ? Math.round(revenue * 100) / 100 : null,
      sessions: sessions > 0 ? sessions : null,
      avgRating,
      occupancy,
    };
  });

/** Public network summary for the landing page. The count only includes real (non-demo) chargers. */
export const getNetworkSummary = createServerFn({ method: "GET" }).handler(async () => {
  const { publicChargerScope, demoFilter } = await import("./public-chargers.server");
  const scope = await publicChargerScope();
  // is_demo has no browser grant, so public reads run server-side with explicit public filters.
  const { supabaseAdmin: supabase } = await import("@/integrations/supabase/client.server");
  const { count, error } = await supabase
    .from("chargers")
    .select("id", { count: "exact", head: true })
    .eq("visibility", "public")
    .eq("approval_status", "approved")
    .eq("is_available", true)
    .eq("is_demo", false)
    .in("country", scope.openCountries);
  if (error) throw new Error(error.message);
  let examplesQuery = supabase
    .from("chargers")
    .select("id,name,city,power_kw,price_per_kwh")
    .eq("visibility", "public")
    .eq("approval_status", "approved")
    .eq("is_available", true)
    .in("country", scope.openCountries);
  const hideDemo = demoFilter(scope);
  if (hideDemo) examplesQuery = examplesQuery.or(hideDemo);
  const { data: examples, error: e2 } = await examplesQuery.order("rating", { ascending: false }).limit(2);
  if (e2) throw new Error(e2.message);
  return { count: count ?? 0, examples: examples ?? [] };
});

/** Payments drivers made at the host's chargers, and the payouts credited to the host. */
export const getHostMoney = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: chargers, error: cErr } = await supabase.from("chargers").select("id,name").eq("host_id", userId);
    if (cErr) throw new Error(cErr.message);
    const names = new Map((chargers ?? []).map((c) => [c.id, c.name]));

    // Sessions on this host's chargers are visible to the host by RLS.
    let payments: { id: string; amount: number; status: string; created_at: string; charger: string; payment_method: string | null }[] = [];
    if (names.size) {
      const { data: sessions, error: sErr } = await supabase
        .from("charging_sessions")
        .select("id,charger_id,payment_method")
        .in("charger_id", [...names.keys()]);
      if (sErr) throw new Error(sErr.message);
      const methodBySession = new Map((sessions ?? []).map(s => [s.id, s.payment_method]));
      const bySession = new Map((sessions ?? []).map((s) => [s.id, s.charger_id]));
      if (bySession.size) {
        // Payments are driver-owned rows; read them server-side, scoped to this host's sessions only.
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: pay, error: pErr } = await supabaseAdmin
          .from("payments")
          .select("id,session_id,amount,status,created_at")
          .in("session_id", [...bySession.keys()])
          .order("created_at", { ascending: false })
          .limit(50);
        if (pErr) throw new Error(pErr.message);
        payments = (pay ?? []).map((p) => ({
          id: p.id,
          amount: Number(p.amount),
          status: p.status,
          created_at: p.created_at,
          charger: names.get(bySession.get(p.session_id ?? "") ?? "") ?? "",
          payment_method: methodBySession.get(p.session_id ?? "") ?? null,
        }));
      }
    }

    const { data: tx, error: tErr } = await supabase
      .from("wallet_transactions")
      .select("id,amount,created_at,description,session_id")
      .eq("user_id", userId)
      .eq("kind", "credit")
      .like("description", "Payout session%")
      .order("created_at", { ascending: false })
      .limit(50);
    if (tErr) throw new Error(tErr.message);
    // Offline payouts are recorded for the books only; the host was paid directly and the wallet balance does not hold them.
    const sessionIds = (tx ?? []).flatMap(t => t.session_id ? [t.session_id] : []);
    const sessionMethods = sessionIds.length ? await supabase.from("charging_sessions").select("id,payment_method").in("id", sessionIds) : { data: [], error: null };
    if (sessionMethods.error) throw new Error(sessionMethods.error.message);
    const methodMap = new Map((sessionMethods.data ?? []).map(s => [s.id, s.payment_method]));
    const payouts = (tx ?? []).map(t => ({ id: t.id, amount: Number(t.amount), created_at: t.created_at, payment_method: t.session_id ? methodMap.get(t.session_id) ?? null : null, offline: !t.session_id || methodMap.get(t.session_id) !== "wallet" }));
    return { payments, payouts };
  });

/** Admin check for this file; returns the admin's countries (null = all). */
const assertAdmin = requireAdmin;

/** Admin badge count: chargers waiting for approval. */
export const adminPendingChargerCount = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const scope = await assertAdmin(context.supabase, context.userId);
    const { count, error } = await restrictToScope(context.supabase
      .from("chargers")
      .select("id", { count: "exact", head: true })
      .eq("approval_status", "pending"), scope);
    if (error) throw new Error(error.message);
    // needs_rereview_at has no browser grant, so it is counted with the service client after the admin check.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count: changed, error: changedError } = await restrictToScope(supabaseAdmin
      .from("chargers")
      .select("id", { count: "exact", head: true })
      .eq("approval_status", "approved")
      .not("needs_rereview_at", "is", null), scope);
    if (changedError) throw new Error(changedError.message);
    return { pending: (count ?? 0) + (changed ?? 0) };
  });

/** Admin queue: chargers waiting for approval, with a short-lived link to each photo. */
export const listPendingChargers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const scope = await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await restrictToScope(supabaseAdmin
      .from("chargers")
      .select("id,host_id,name,description,address,city,country,latitude,longitude,connector,power_kw,price_per_kwh,currency,photo_url,created_at")
      .eq("approval_status", "pending"), scope)
      .order("created_at", { ascending: true })
      .limit(100);
    if (error) throw new Error(error.message);
    const rows = data ?? [];
    const ids = rows.map((c) => c.id);
    const [{ data: details }, { data: checks }] = ids.length
      ? await Promise.all([
          supabaseAdmin.from("charger_details").select("charger_id,photo_paths,access_note").in("charger_id", ids),
          supabaseAdmin.from("charger_checks").select("charger_id,plate_photo_path,power_photo_path").in("charger_id", ids),
        ])
      : [{ data: [] }, { data: [] }];
    const detailOf = new Map((details ?? []).map((d) => [d.charger_id, d]));
    const checkOf = new Map((checks ?? []).map((d) => [d.charger_id, d]));
    const { signPaths } = await import("./photo-upload.server");
    const sign = await signPaths(rows.flatMap((c) => [
      c.photo_url,
      ...(detailOf.get(c.id)?.photo_paths ?? []),
      checkOf.get(c.id)?.plate_photo_path,
      checkOf.get(c.id)?.power_photo_path,
    ]));
    return rows.map((c) => {
      const d = detailOf.get(c.id);
      const k = checkOf.get(c.id);
      const photos = (d?.photo_paths?.length ? d.photo_paths : c.photo_url ? [c.photo_url] : []).map(sign).filter((u): u is string => !!u);
      return {
        ...c,
        latitude: Number(c.latitude),
        longitude: Number(c.longitude),
        photo: sign(c.photo_url),
        photos,
        accessNote: d?.access_note ?? "",
        platePhoto: sign(k?.plate_photo_path),
        powerPhoto: sign(k?.power_photo_path),
      };
    });
  });

export const reviewCharger = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        decision: z.enum(["approved", "rejected"]),
        reason: z.string().trim().max(500).optional(),
      })
      .refine((d) => d.decision === "approved" || (d.reason && d.reason.length >= 3), "A reason is required to reject")
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    const scope = await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: target, error: targetError } = await supabaseAdmin.from("chargers").select("country").eq("id", data.id).maybeSingle();
    if (targetError) throw new Error(targetError.message);
    if (!target || !inScope(scope, target.country)) throw new Error("Not authorized");
    const { data: row, error } = await supabaseAdmin
      .from("chargers")
      .update({
        approval_status: data.decision,
        rejection_reason: data.decision === "rejected" ? data.reason! : null,
        reviewed_at: new Date().toISOString(),
        reviewed_by: context.userId,
      })
      .eq("id", data.id)
      .eq("approval_status", "pending")
      .select("id")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) throw new Error("This charger is no longer waiting for review");
    return { ok: true };
  });

/** Approved chargers whose name, connector, power, price, photos or access note changed after approval, for an admin second look. */
export const listRereviewChargers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const scope = await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await restrictToScope(supabaseAdmin
      .from("chargers")
      .select("id,name,address,city,country,photo_url,connector,power_kw,price_per_kwh,needs_rereview_at")
      .eq("approval_status", "approved")
      .not("needs_rereview_at", "is", null), scope)
      .order("needs_rereview_at", { ascending: true })
      .limit(100);
    if (error) throw new Error(error.message);
    const rows = data ?? [];
    const { data: details, error: dErr } = rows.length
      ? await supabaseAdmin.from("charger_details").select("charger_id,photo_paths,access_note").in("charger_id", rows.map((r) => r.id))
      : { data: [], error: null };
    if (dErr) throw new Error(dErr.message);
    const byId = new Map((details ?? []).map((d) => [d.charger_id, d]));
    return Promise.all(
      rows.map(async (c) => {
        const d = byId.get(c.id);
        const paths = (d?.photo_paths?.length ? d.photo_paths : c.photo_url ? [c.photo_url] : []).slice(0, 6);
        const privatePaths = paths.filter((p) => !/^https?:\/\//.test(p));
        const { data: urls } = privatePaths.length
          ? await supabaseAdmin.storage.from("charger-photos").createSignedUrls(privatePaths, 3600)
          : { data: [] };
        const signed = new Map((urls ?? []).map((u) => [u.path, u.signedUrl]));
        const photos = paths.flatMap((p) => {
          const url = /^https?:\/\//.test(p) ? p : signed.get(p);
          return url ? [url] : [];
        });
        return { id: c.id, name: c.name, address: c.address, city: c.city, country: c.country, connector: c.connector, power_kw: c.power_kw, price_per_kwh: c.price_per_kwh, needs_rereview_at: c.needs_rereview_at!, access_note: d?.access_note ?? "", photos };
      }),
    );
  });

/** Clears the re-review flag; the charger stays published either way. */
export const markChargerReviewed = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const scope = await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await restrictToScope(supabaseAdmin.from("chargers").update({ needs_rereview_at: null }).eq("id", data.id), scope);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Host resubmits a rejected charger, optionally with a new photo. */
export const resubmitCharger = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid(), photo_path: z.string().min(1).max(300).optional() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: c, error } = await context.supabase.from("chargers").select("id,host_id,approval_status,photo_url").eq("id", data.id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!c || c.host_id !== context.userId) throw new Error("Not authorized");
    if (c.approval_status !== "rejected") throw new Error("Only a rejected charger can be resubmitted");
    {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: check } = await supabaseAdmin.from("charger_checks").select("charger_id").eq("charger_id", data.id).maybeSingle();
      if (!check) throw new Error("Add a photo of the charger's label plate first.");
    }
    if (data.photo_path && !data.photo_path.startsWith(`${context.userId}/`)) throw new Error("Invalid photo");
    const photo = data.photo_path ?? c.photo_url;
    if (!photo) throw new Error("Upload a photo of the charger first.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: uErr } = await supabaseAdmin
      .from("chargers")
      .update({ approval_status: "pending", photo_url: photo, rejection_reason: null })
      .eq("id", data.id);
    if (uErr) throw new Error(uErr.message);
    return { ok: true };
  });
