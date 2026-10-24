import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { MODE_NOTIFICATION_KINDS, type AccountMode } from "./account-intent";

async function verifyMode(context: { supabase: import("@supabase/supabase-js").SupabaseClient; userId: string }, mode: AccountMode) {
  if (mode === "driver") return;
  const { data, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: mode });
  if (error || data !== true) throw new Error("Not authorized");
}

export const listNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ mode: z.enum(["driver", "host", "admin"]), offset: z.number().int().min(0).max(100000).default(0) }).parse(raw))
  .handler(async ({ data, context }) => {
    await verifyMode(context, data.mode);
    const { data: rows, error } = await context.supabase.from("notifications")
      .select("id,kind,text_key,parameters,link,created_at,read_at")
      .eq("user_id", context.userId).in("kind", MODE_NOTIFICATION_KINDS[data.mode]).order("created_at", { ascending: false }).order("id", { ascending: false })
      .range(data.offset, data.offset + 29);
    const { count, error: countError } = await context.supabase.from("notifications")
      .select("id", { count: "exact", head: true }).eq("user_id", context.userId).in("kind", MODE_NOTIFICATION_KINDS[data.mode]).is("read_at", null);
    if (error || countError) throw new Error("Notifications unavailable");
    return { rows: rows ?? [], unread: count ?? 0 };
  });

export const markNotificationsRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ mode: z.enum(["driver", "host", "admin"]), id: z.string().uuid().optional(), before: z.string().datetime().optional() }).refine(d => !!d.id || !!d.before).parse(raw))
  .handler(async ({ data, context }) => {
    await verifyMode(context, data.mode);
    // Recipient predicate is enforced again on the privileged write.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let query = supabaseAdmin.from("notifications").update({ read_at: new Date().toISOString() })
      .eq("user_id", context.userId).in("kind", MODE_NOTIFICATION_KINDS[data.mode]).is("read_at", null);
    if (data.id) query = query.eq("id", data.id);
    else if (data.before) query = query.lte("created_at", data.before);
    const { error } = await query;
    if (error) throw new Error("Could not mark notifications read");
    return { ok: true };
  });