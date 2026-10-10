import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { fetchAll, utcDay } from "@/lib/admin-overview.functions";

/** Source bucket for users without any campaign touch. */
export const DIRECT = "__direct";
/** Source bucket for users who arrived only through a share code (no utm_source). */
export const REFERRAL = "__referral";

export type GrowthDay = { date: string; drivers: number; hosts: number };
export type GrowthSourceRow = {
  source: string;
  medium: string;
  campaign: string;
  users: number;
  drivers: number;
  hosts: number;
};
export type GrowthRefRow = {
  code: string;
  invited_by_user: boolean;
  users: number;
  drivers: number;
  hosts: number;
};
export type GrowthChargerRow = {
  source: string;
  listed: number;
  approved: number;
  listed_30d: number;
  approved_30d: number;
};

const DAY_MS = 86_400_000;

type Attribution = {
  user_id: string;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  ref_code: string | null;
};

const sourceOf = (a: Attribution | undefined) => a?.utm_source || (a?.ref_code ? REFERRAL : DIRECT);

/**
 * Admin growth numbers: sign-ups over the last 30 UTC days by role, campaign source and share
 * code, and chargers by the host's source. Counts only; no names, emails or user ids leave here.
 */
export const getAdminGrowth = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || isAdmin !== true) throw new Error("Not authorized");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const nowMs = Date.now();
    const start = Date.parse(`${utcDay(nowMs)}T00:00:00.000Z`) - 29 * DAY_MS;
    const since = new Date(start).toISOString();

    const [roles, attribution, codes, chargers] = await Promise.all([
      fetchAll<{ user_id: string; role: "driver" | "host"; created_at: string }>(() =>
        supabaseAdmin
          .from("user_roles")
          .select("user_id,role,created_at")
          .in("role", ["driver", "host"])
          .gte("created_at", since)
          .order("id"),
      ),
      fetchAll<Attribution>(() =>
        supabaseAdmin
          .from("signup_attribution")
          .select("user_id,utm_source,utm_medium,utm_campaign,ref_code")
          .order("user_id"),
      ),
      fetchAll<{ code: string }>(() =>
        supabaseAdmin.from("referral_codes").select("code").order("code"),
      ),
      fetchAll<{
        host_id: string | null;
        approval_status: string;
        created_at: string;
        reviewed_at: string | null;
      }>(() =>
        supabaseAdmin
          .from("chargers")
          .select("host_id,approval_status,created_at,reviewed_at")
          .eq("is_demo", false)
          .order("id"),
      ),
    ]);
    if (!roles || !attribution || !codes || !chargers) throw new Error("Growth data unavailable");

    const byUser = new Map(attribution.map((a) => [a.user_id, a]));
    const knownCodes = new Set(codes.map((c) => c.code));

    const days = new Map<string, GrowthDay>(
      Array.from({ length: 30 }, (_, i) => {
        const date = utcDay(start + i * DAY_MS);
        return [date, { date, drivers: 0, hosts: 0 }];
      }),
    );
    const sources = new Map<string, GrowthSourceRow & { ids: Set<string> }>();
    const refs = new Map<string, GrowthRefRow & { ids: Set<string> }>();
    const totals = { users: new Set<string>(), drivers: 0, hosts: 0 };

    for (const r of roles) {
      const ms = Date.parse(r.created_at);
      if (!Number.isFinite(ms) || ms < start) continue;
      const key = r.role === "host" ? "hosts" : "drivers";
      const day = days.get(utcDay(ms));
      if (day) day[key]++;
      totals[key]++;
      totals.users.add(r.user_id);

      const a = byUser.get(r.user_id);
      const source = sourceOf(a);
      const medium = a?.utm_medium ?? "";
      const campaign = a?.utm_campaign ?? "";
      const sKey = JSON.stringify([source, medium, campaign]);
      let s = sources.get(sKey);
      if (!s) {
        s = { source, medium, campaign, users: 0, drivers: 0, hosts: 0, ids: new Set() };
        sources.set(sKey, s);
      }
      s[key]++;
      s.ids.add(r.user_id);

      if (a?.ref_code) {
        let f = refs.get(a.ref_code);
        if (!f) {
          f = {
            code: a.ref_code,
            invited_by_user: knownCodes.has(a.ref_code),
            users: 0,
            drivers: 0,
            hosts: 0,
            ids: new Set(),
          };
          refs.set(a.ref_code, f);
        }
        f[key]++;
        f.ids.add(r.user_id);
      }
    }

    const chargerRows = new Map<string, GrowthChargerRow>();
    for (const c of chargers) {
      const source = sourceOf(c.host_id ? byUser.get(c.host_id) : undefined);
      let row = chargerRows.get(source);
      if (!row) {
        row = { source, listed: 0, approved: 0, listed_30d: 0, approved_30d: 0 };
        chargerRows.set(source, row);
      }
      row.listed++;
      if (Date.parse(c.created_at) >= start) row.listed_30d++;
      if (c.approval_status === "approved") {
        row.approved++;
        if (c.reviewed_at && Date.parse(c.reviewed_at) >= start) row.approved_30d++;
      }
    }

    const strip = <T extends { ids: Set<string> }>({ ids, ...rest }: T) => ({
      ...rest,
      users: ids.size,
    });
    const bySize = (a: { users: number }, b: { users: number }) => b.users - a.users;

    return {
      generatedAt: new Date(nowMs).toISOString(),
      totals: { users: totals.users.size, drivers: totals.drivers, hosts: totals.hosts },
      daily: [...days.values()],
      bySource: [...sources.values()].map(strip).sort(bySize) as GrowthSourceRow[],
      byRef: [...refs.values()].map(strip).sort(bySize) as GrowthRefRow[],
      chargersBySource: [...chargerRows.values()].sort((a, b) => b.listed - a.listed),
    };
  });
