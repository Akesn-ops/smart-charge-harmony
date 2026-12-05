import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { SOLUTION_LINES } from "@/lib/solutions";
import { inScope, requireAdmin, restrictToScope } from "./admin-scope";

export const SUPPORT_CATEGORIES = ["charging", "payment", "host", "account", "other", "solutions"] as const;
export const SUPPORT_STATUSES = ["open", "answered", "closed"] as const;

// Ad-hoc limits (no platform rate limiter yet): counted from the table itself.
const PER_SENDER_PER_DAY = 5;
const PER_SENDER_COOLDOWN_MS = 60_000;
const ANON_GLOBAL_PER_HOUR = 30;
const REPLIES_PER_DAY = 30;

const base = {
  category: z.enum(SUPPORT_CATEGORIES),
  message: z.string().trim().min(5).max(4000),
  charger_id: z.string().uuid().optional(),
  solution_line: z.enum(SOLUTION_LINES).optional(),
};

/** Admin check for this file; returns the admin's countries (null = all). Requests carry the sender's country. */
const assertAdmin = requireAdmin;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function checkSenderLimit(admin: any, column: "user_id" | "contact_email", value: string) {
  const since = new Date(Date.now() - 86_400_000).toISOString();
  const { data, error } = await admin
    .from("support_requests")
    .select("created_at")
    .eq(column, value)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(PER_SENDER_PER_DAY);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as { created_at: string }[];
  if (rows.length >= PER_SENDER_PER_DAY) throw new Error("rate_limited_day");
  if (rows[0] && Date.now() - new Date(rows[0].created_at).getTime() < PER_SENDER_COOLDOWN_MS) throw new Error("rate_limited_minute");
}

/** Signed-in sender. Email is never typed; session/charger context is verified against what the caller may see. */
export const createSupportRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ ...base, session_id: z.string().uuid().optional() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await checkSenderLimit(supabaseAdmin, "user_id", context.userId);
    let chargerId = data.charger_id ?? null;
    if (data.session_id) {
      // RLS: only the driver or the charger's host can see the session.
      const { data: s } = await context.supabase.from("charging_sessions").select("id,charger_id").eq("id", data.session_id).maybeSingle();
      if (!s) throw new Error("Session not found");
      chargerId = s.charger_id;
    } else if (chargerId) {
      const { data: c } = await context.supabase.from("chargers").select("id").eq("id", chargerId).maybeSingle();
      if (!c) chargerId = null;
    }
    const { data: row, error } = await supabaseAdmin
      .from("support_requests")
      .insert({ user_id: context.userId, category: data.category, solution_line: data.category === "solutions" ? data.solution_line ?? null : null, message: data.message, session_id: data.session_id ?? null, charger_id: chargerId })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

/** Attach earlier signed-out requests to the caller, only when their email is confirmed. Never touches requests that already have an owner. */
export const claimMySupportRequests = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.auth.admin.getUserById(context.userId);
    const user = data?.user;
    if (error || !user?.email || !user.email_confirmed_at) return { claimed: 0 };
    const { data: rows, error: upErr } = await supabaseAdmin
      .from("support_requests")
      .update({ user_id: context.userId })
      .is("user_id", null)
      .ilike("contact_email", user.email.replace(/[\\%_]/g, "\\$&"))
      .select("id");
    if (upErr) throw new Error(upErr.message);
    return { claimed: rows?.length ?? 0 };
  });

/** Logged-out sender: must give an email; no session context; charger only if publicly approved. */
export const createPublicSupportRequest = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) =>
    z.object({ ...base, email: z.string().trim().toLowerCase().email().max(255), website: z.string().max(0).optional() }).parse(raw),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await checkSenderLimit(supabaseAdmin, "contact_email", data.email);
    const { count } = await supabaseAdmin
      .from("support_requests")
      .select("id", { count: "exact", head: true })
      .is("user_id", null)
      .gte("created_at", new Date(Date.now() - 3_600_000).toISOString());
    if ((count ?? 0) >= ANON_GLOBAL_PER_HOUR) throw new Error("rate_limited_busy");
    let chargerId: string | null = null;
    if (data.charger_id) {
      const { data: c } = await supabaseAdmin.from("chargers").select("id").eq("id", data.charger_id).eq("approval_status", "approved").maybeSingle();
      chargerId = c?.id ?? null;
    }
    const { error } = await supabaseAdmin
      .from("support_requests")
      .insert({ contact_email: data.email, category: data.category, solution_line: data.category === "solutions" ? data.solution_line ?? null : null, message: data.message, charger_id: chargerId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listMySupportRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("support_requests")
      .select("id,category,solution_line,message,status,created_at,updated_at,session_id,charger_id,chargers(name),support_replies(id,is_admin,body,created_at,author_id)")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => ({
      ...r,
      support_replies: [...(r.support_replies ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at)),
    }));
  });

/** Sender adds to their own thread; reopens it. */
export const replyMySupportRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid(), body: z.string().trim().min(1).max(4000) }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: r } = await context.supabase.from("support_requests").select("id,user_id,status").eq("id", data.id).maybeSingle();
    if (!r || r.user_id !== context.userId) throw new Error("Not authorized");
    if (r.status === "closed") throw new Error("This request is closed");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count } = await supabaseAdmin
      .from("support_replies")
      .select("id", { count: "exact", head: true })
      .eq("author_id", context.userId)
      .gte("created_at", new Date(Date.now() - 86_400_000).toISOString());
    if ((count ?? 0) >= REPLIES_PER_DAY) throw new Error("rate_limited_day");
    const { error } = await supabaseAdmin.from("support_replies").insert({ request_id: r.id, author_id: context.userId, is_admin: false, body: data.body });
    if (error) throw new Error(error.message);
    await supabaseAdmin.from("support_requests").update({ status: "open", updated_at: new Date().toISOString() }).eq("id", r.id);
    return { ok: true };
  });

export const adminSupportCounts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const scope = await assertAdmin(context.supabase, context.userId);
    const { count } = await restrictToScope(context.supabase.from("support_requests").select("id", { count: "exact", head: true }).eq("status", "open"), scope);
    return { open: count ?? 0 };
  });

export const adminListSupport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    z.object({ status: z.enum(SUPPORT_STATUSES).optional(), category: z.enum(SUPPORT_CATEGORIES).optional() }).parse(raw),
  )
  .handler(async ({ data, context }) => {
    const scope = await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let q = restrictToScope(supabaseAdmin
      .from("support_requests")
      .select("id,user_id,contact_email,category,solution_line,message,status,created_at,updated_at,session_id,charger_id,via_assistant,support_replies(id,is_admin,body,created_at)"), scope)
      .order("created_at", { ascending: false })
      .limit(100);
    if (data.status) q = q.eq("status", data.status);
    if (data.category) q = q.eq("category", data.category);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    const list = rows ?? [];

    const sessionIds = [...new Set(list.map((r) => r.session_id).filter(Boolean))] as string[];
    const { data: sessions } = sessionIds.length
      ? await supabaseAdmin.from("charging_sessions").select("id,charger_id,driver_id,metered_kwh,final_cost,status").in("id", sessionIds)
      : { data: [] };
    const chargerIds = [...new Set([...list.map((r) => r.charger_id), ...(sessions ?? []).map((s) => s.charger_id)].filter(Boolean))] as string[];
    const { data: chargers } = chargerIds.length
      ? await supabaseAdmin.from("chargers").select("id,name,city,host_id").in("id", chargerIds)
      : { data: [] };
    const people = [...new Set([...list.map((r) => r.user_id), ...(chargers ?? []).map((c) => c.host_id)].filter(Boolean))] as string[];
    const { data: profiles } = people.length ? await supabaseAdmin.from("profiles").select("id,full_name").in("id", people) : { data: [] };
    const names = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));
    const emails = new Map<string, string>();
    await Promise.all(
      list
        .map((r) => r.user_id)
        .filter((v, i, a): v is string => !!v && a.indexOf(v) === i)
        .map(async (uid) => {
          const { data: u } = await supabaseAdmin.auth.admin.getUserById(uid);
          if (u?.user?.email) emails.set(uid, u.user.email);
        }),
    );
    const sMap = new Map((sessions ?? []).map((s) => [s.id, s]));
    const cMap = new Map((chargers ?? []).map((c) => [c.id, c]));

    return list.map((r) => {
      const s = r.session_id ? sMap.get(r.session_id) : undefined;
      const c = cMap.get(s?.charger_id ?? r.charger_id ?? "");
      return {
        id: r.id,
        category: r.category,
        solution_line: r.solution_line,
        via_assistant: r.via_assistant,
        message: r.message,
        status: r.status,
        created_at: r.created_at,
        sender: r.user_id ? { name: names.get(r.user_id) ?? null, email: emails.get(r.user_id) ?? null, signedIn: true } : { name: null, email: r.contact_email, signedIn: false },
        charger: c ? { name: c.name, city: c.city, host: names.get(c.host_id ?? "") ?? (c.host_id ? `#${c.host_id.slice(0, 8)}` : null) } : null,
        session: s ? { id: s.id, status: s.status, metered_kwh: s.metered_kwh != null ? Number(s.metered_kwh) : null, amount: s.final_cost != null ? Number(s.final_cost) : null } : null,
        replies: [...(r.support_replies ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at)),
      };
    });
  });

export const adminReplySupport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    z.object({ id: z.string().uuid(), body: z.string().trim().max(4000).optional(), status: z.enum(SUPPORT_STATUSES) }).parse(raw),
  )
  .handler(async ({ data, context }) => {
    const scope = await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (scope !== null) {
      const { data: target, error: targetError } = await supabaseAdmin.from("support_requests").select("country").eq("id", data.id).maybeSingle();
      if (targetError) throw new Error(targetError.message);
      if (!target || !inScope(scope, (target as { country?: string | null }).country)) throw new Error("Not authorized");
    }
    if (data.body) {
      const { error } = await supabaseAdmin.from("support_replies").insert({ request_id: data.id, author_id: context.userId, is_admin: true, body: data.body });
      if (error) throw new Error(error.message);
    }
    const { error } = await supabaseAdmin.from("support_requests").update({ status: data.status, updated_at: new Date().toISOString() }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
