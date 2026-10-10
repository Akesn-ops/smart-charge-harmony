import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Setup facts for the caller's own chargers. Chargers are scoped to host_id first; the
 * side-table reads only ever use those owned ids, so no other host's data is returned.
 */
export const getHostSetup = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: chargers, error } = await context.supabase
      .from("chargers")
      .select("id,country,photo_url")
      .eq("host_id", context.userId);
    if (error) throw new Error(error.message);
    const ids = (chargers ?? []).map((c) => c.id);
    if (!ids.length) return [];
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const countries = [...new Set((chargers ?? []).map((c) => c.country))];
    const [details, hours, methods, catalog] = await Promise.all([
      supabaseAdmin.from("charger_details").select("charger_id,photo_paths,access_note").in("charger_id", ids),
      supabaseAdmin.from("charger_hours").select("charger_id").in("charger_id", ids),
      supabaseAdmin.from("charger_payment_methods").select("charger_id,methods").in("charger_id", ids),
      supabaseAdmin.from("countries").select("code,payment_methods,wallet_enabled").in("code", countries),
    ]);
    for (const r of [details, hours, methods, catalog]) if (r.error) throw new Error(r.error.message);
    const detailBy = new Map((details.data ?? []).map((d) => [d.charger_id, d]));
    const hourCount = new Map<string, number>();
    for (const h of hours.data ?? []) hourCount.set(h.charger_id, (hourCount.get(h.charger_id) ?? 0) + 1);
    const methodsBy = new Map((methods.data ?? []).map((m) => [m.charger_id, m.methods ?? []]));
    const allowedBy = new Map(
      (catalog.data ?? []).map((c) => [c.code, [...(c.payment_methods ?? []).filter((m: string) => m !== "wallet"), ...(c.wallet_enabled ? ["wallet"] : [])]]),
    );
    return (chargers ?? []).map((c) => {
      const d = detailBy.get(c.id);
      const photos = d?.photo_paths?.length ?? (c.photo_url ? 1 : 0);
      const allowed = allowedBy.get(c.country) ?? [];
      return {
        id: c.id,
        photos,
        accessNote: !!d?.access_note?.trim(),
        hoursSet: (hourCount.get(c.id) ?? 0) > 0,
        paymentMethods: (methodsBy.get(c.id) ?? []).filter((m) => allowed.includes(m)).length,
      };
    });
  });

/**
 * Everything a printed sticker needs. Owner-only: the check-in QR value is returned only after
 * the charger's host_id matches the caller.
 */
export const getHostChargerSticker = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: c, error } = await supabaseAdmin
      .from("chargers")
      .select("id,name,qr_code,host_id,country")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!c || c.host_id !== context.userId) throw new Error("Not your charger");
    const { loadCountrySettings } = await import("./countries.server");
    const settings = await loadCountrySettings(context.supabase, c.country);
    return {
      id: c.id,
      name: c.name,
      qr_code: c.qr_code,
      languages: settings.languages,
      supportWhatsapp: settings.supportWhatsapp,
    };
  });
