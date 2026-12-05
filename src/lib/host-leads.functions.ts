import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { HOST_LEAD_STATUSES, HostLeadInput, LEADS_PER_PHONE_PER_DAY, toCsv } from "@/lib/host-leads";
import { adminsForCountry, inScope, requireAdmin, restrictToScope } from "./admin-scope";

/** Admin check for this file; returns the admin's countries (null = all). Leads carry their country. */
const assertAdmin = requireAdmin;

/** Signed-in caller if the request carries a valid session token; anonymous callers get null. */
async function optionalUserId(admin: { auth: { getUser: (token: string) => Promise<{ data: { user: { id: string } | null } }> } }) {
  const header = getRequest()?.headers.get("authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7) : "";
  if (token.split(".").length !== 3) return null;
  try {
    const { data } = await admin.auth.getUser(token);
    return data.user?.id ?? null;
  } catch {
    return null;
  }
}

/** Public: "Become a host, we will call you". Writes only through the service role. */
export const submitHostLead = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) => HostLeadInput.parse(raw))
  .handler(async ({ data }) => {
    // Honeypot: bots fill the hidden field; pretend success and store nothing.
    if (data.website) return { ok: true };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: country } = await supabaseAdmin.from("countries").select("code,search_bbox").eq("code", data.country).maybeSingle();
    if (!country) throw new Error("Country not found");
    if (data.latitude !== undefined && data.longitude !== undefined) {
      const box = country.search_bbox as number[] | null;
      if (box && box.length === 4 && (data.longitude < box[0]! || data.latitude < box[1]! || data.longitude > box[2]! || data.latitude > box[3]!)) {
        throw new Error("Pin is outside the selected country");
      }
    }
    const since = new Date(Date.now() - 86_400_000).toISOString();
    const { count, error: countError } = await supabaseAdmin
      .from("host_leads").select("id", { count: "exact", head: true }).eq("phone", data.phone).gte("created_at", since);
    if (countError) { console.error("host lead count failed:", countError.message); throw new Error("request_failed"); }
    if ((count ?? 0) >= LEADS_PER_PHONE_PER_DAY) throw new Error("rate_limited_day");
    const userId = await optionalUserId(supabaseAdmin);
    const { data: row, error } = await supabaseAdmin.from("host_leads").insert({
      name: data.name,
      phone: data.phone,
      email: data.email ?? null,
      country: data.country,
      latitude: data.latitude ?? null,
      longitude: data.longitude ?? null,
      place_note: data.place_note ?? null,
      has_charger: data.has_charger,
      charger_details: data.has_charger ? data.charger_details ?? null : null,
      message: data.message ?? null,
      language: data.language ?? null,
      utm_source: data.utm_source ?? null,
      utm_medium: data.utm_medium ?? null,
      utm_campaign: data.utm_campaign ?? null,
      ref_code: data.ref_code ?? null,
      user_id: userId,
    }).select("id").single();
    if (error) {
      console.error("host lead insert failed:", error.message);
      throw new Error(/rate_limited/i.test(error.message) ? "rate_limited" : "request_failed");
    }
    // Bell for the admins of the lead's country (and global admins); a failure here must not lose the lead.
    try {
      const admins = await adminsForCountry(supabaseAdmin, data.country);
      if (admins.length) {
        await supabaseAdmin.from("notifications").insert(
          admins.map(user_id => ({ user_id, kind: "host_lead_new", text_key: "notifications.host_lead_new", link: `/admin/leads?notification=${row.id}` })),
        );
      }
    } catch (e) {
      console.error("host lead notification skipped:", e);
    }
    return { ok: true };
  });

const ListInput = z.object({
  status: z.enum(HOST_LEAD_STATUSES).optional(),
  country: z.string().regex(/^[A-Z]{2}$/).optional(),
});
const LEADS_PAGE_SIZE = 500;
const PageInput = ListInput.extend({ offset: z.number().int().min(0).max(1_000_000).optional() });

const LEAD_COLUMNS = "id,created_at,name,phone,email,country,latitude,longitude,place_note,has_charger,charger_details,message,language,utm_source,utm_medium,utm_campaign,ref_code,user_id,status,admin_notes,contacted_at,updated_at";

export const adminListHostLeads = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => PageInput.parse(raw))
  .handler(async ({ data, context }) => {
    const scope = await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const from = data.offset ?? 0;
    let q = restrictToScope(supabaseAdmin.from("host_leads").select(LEAD_COLUMNS), scope).order("created_at", { ascending: false }).order("id").range(from, from + LEADS_PAGE_SIZE - 1);
    if (data.status) q = q.eq("status", data.status);
    if (data.country) q = q.eq("country", data.country);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return { rows: rows ?? [], hasMore: (rows?.length ?? 0) === LEADS_PAGE_SIZE };
  });

export const adminUpdateHostLead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    z.object({ id: z.string().uuid(), status: z.enum(HOST_LEAD_STATUSES).optional(), admin_notes: z.string().trim().max(2000).optional() }).parse(raw))
  .handler(async ({ data, context }) => {
    const scope = await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: target, error: targetError } = await supabaseAdmin.from("host_leads").select("country").eq("id", data.id).maybeSingle();
    if (targetError) throw new Error(targetError.message);
    if (!target || !inScope(scope, target.country)) throw new Error("Not authorized");
    const now = new Date().toISOString();
    const update: { status?: string; admin_notes?: string | null; contacted_at?: string; updated_at: string } = { updated_at: now };
    if (data.status) {
      update.status = data.status;
      if (data.status !== "new") {
        const { data: cur } = await supabaseAdmin.from("host_leads").select("contacted_at").eq("id", data.id).maybeSingle();
        if (cur && !cur.contacted_at) update.contacted_at = now;
      }
    }
    if (data.admin_notes !== undefined) update.admin_notes = data.admin_notes || null;
    const { error } = await supabaseAdmin.from("host_leads").update(update).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Counts per status and country for the admin overview. */
export const adminHostLeadCounts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const scope = await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await restrictToScope(supabaseAdmin.from("host_leads").select("status,country"), scope).limit(10000);
    if (error) throw new Error(error.message);
    const byStatus: Record<string, number> = {};
    const byCountry: Record<string, number> = {};
    for (const r of data ?? []) {
      byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;
      if (r.status === "new") byCountry[r.country] = (byCountry[r.country] ?? 0) + 1;
    }
    return { total: data?.length ?? 0, byStatus, newByCountry: byCountry };
  });

export const adminExportHostLeads = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => ListInput.parse(raw))
  .handler(async ({ data, context }) => {
    const scope = await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let q = restrictToScope(supabaseAdmin.from("host_leads").select(LEAD_COLUMNS), scope).order("created_at", { ascending: false }).limit(5000);
    if (data.status) q = q.eq("status", data.status);
    if (data.country) q = q.eq("country", data.country);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    const columns = LEAD_COLUMNS.split(",");
    return { csv: toCsv((rows ?? []) as Record<string, unknown>[], columns) };
  });
