import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { fetchAll } from "@/lib/admin-overview.functions";
import { POWER_FRESHNESS_MS } from "@/lib/power-status";

/** Problems an admin should look at; each is a plain count (null when it could not be read). */
export const HEALTH_CHECKS = [
  "no_photo",
  "no_payment_method",
  "stale_power",
  "stuck_bookings",
  "unpaid_sessions",
  "unanswered_requests",
] as const;
export type HealthCheck = (typeof HEALTH_CHECKS)[number];

const HOUR_MS = 3_600_000;

/** Read-only health counts for administrators; real (non-demo) chargers only. */
export const getAdminHealth = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || isAdmin !== true) throw new Error("Not authorized");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const nowMs = Date.now();
    const ago = (h: number) => new Date(nowMs - h * HOUR_MS).toISOString();

    const count = async (build: () => PromiseLike<{ count: number | null; error: unknown }>) => {
      const { count: n, error } = await build();
      if (error) {
        console.error("admin health check skipped:", error);
        return null;
      }
      return n ?? 0;
    };

    const [chargers, details, methods, power, stuck, unpaid, unanswered] = await Promise.all([
      fetchAll<{ id: string; photo_url: string | null }>(() =>
        supabaseAdmin
          .from("chargers")
          .select("id,photo_url")
          .eq("approval_status", "approved")
          .eq("is_demo", false)
          .order("id"),
      ),
      fetchAll<{ charger_id: string; photo_paths: string[] | null }>(() =>
        supabaseAdmin.from("charger_details").select("charger_id,photo_paths").order("charger_id"),
      ),
      fetchAll<{ charger_id: string; methods: string[] | null }>(() =>
        supabaseAdmin
          .from("charger_payment_methods")
          .select("charger_id,methods")
          .order("charger_id"),
      ),
      fetchAll<{ charger_id: string; reported_at: string }>(() =>
        supabaseAdmin.from("charger_power_status").select("charger_id,reported_at").order("charger_id"),
      ),
      count(() =>
        supabaseAdmin
          .from("reservations")
          .select("id", { count: "exact", head: true })
          .eq("status", "pending")
          .lt("created_at", ago(24)),
      ),
      count(() =>
        supabaseAdmin
          .from("charging_sessions")
          .select("id", { count: "exact", head: true })
          .eq("status", "awaiting_payment")
          .lt("started_at", ago(48)),
      ),
      count(() =>
        supabaseAdmin
          .from("support_requests")
          .select("id", { count: "exact", head: true })
          .eq("status", "open")
          .lt("created_at", ago(24)),
      ),
    ]);

    const withPhotos = new Set(
      (details ?? []).filter((d) => (d.photo_paths ?? []).length > 0).map((d) => d.charger_id),
    );
    const withMethods = new Set(
      (methods ?? []).filter((m) => (m.methods ?? []).length > 0).map((m) => m.charger_id),
    );
    const lastReport = new Map((power ?? []).map((p) => [p.charger_id, Date.parse(p.reported_at)]));

    const counts: Record<HealthCheck, number | null> = {
      no_photo:
        chargers && details
          ? chargers.filter((c) => !c.photo_url?.trim() && !withPhotos.has(c.id)).length
          : null,
      no_payment_method:
        chargers && methods ? chargers.filter((c) => !withMethods.has(c.id)).length : null,
      stale_power:
        chargers && power
          ? chargers.filter((c) => {
              const at = lastReport.get(c.id);
              return at == null || !Number.isFinite(at) || nowMs - at > POWER_FRESHNESS_MS;
            }).length
          : null,
      stuck_bookings: stuck,
      unpaid_sessions: unpaid,
      unanswered_requests: unanswered,
    };
    return { generatedAt: new Date(nowMs).toISOString(), counts };
  });
