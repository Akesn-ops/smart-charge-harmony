import { createServerFn } from "@tanstack/react-start";
import { inScope, requireAdmin } from "./admin-scope";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { POWER_FRESHNESS_MS } from "@/lib/power-status";

export const OVERVIEW_WINDOWS = ["today", "d7", "d30"] as const;
export type OverviewWindow = (typeof OVERVIEW_WINDOWS)[number];

/** Metrics counted inside a time window (UTC calendar days, today included). */
export const WINDOW_METRICS = [
  "new_drivers",
  "new_hosts",
  "chargers_pending",
  "chargers_approved",
  "chargers_rejected",
  "bookings_made",
  "bookings_cancelled",
  "sessions_completed",
  "kwh",
  "amount",
  "escalations",
] as const;
export type WindowMetric = (typeof WINDOW_METRICS)[number];

/** Metrics that describe the network right now, independent of the window. */
export const NOW_METRICS = ["pending_approvals", "open_requests", "stale_power"] as const;
export type NowMetric = (typeof NOW_METRICS)[number];

/** Country bucket for rows whose country cannot be resolved (e.g. anonymous support requests). */
export const UNKNOWN_COUNTRY = "—";

type Counts<K extends string> = Record<K, number | null>;
export type CountryOverview = {
  code: string;
  currency: string | null;
  windows: Record<OverviewWindow, Counts<WindowMetric>>;
  now: Counts<NowMetric>;
};
export type DailyPoint = { date: string; bookings: number | null; sessions: number | null };

const DAY_MS = 86_400_000;
const PAGE = 1000;
const MAX_PAGES = 50;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Query = any;

/** Fetches every page of a query; returns null when the table or column is unavailable so the metric is skipped. */
export async function fetchAll<T>(build: () => Query): Promise<T[] | null> {
  const out: T[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const { data, error } = await build().range(page * PAGE, page * PAGE + PAGE - 1);
    if (error) {
      console.error("admin overview metric skipped:", error.message);
      return null;
    }
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < PAGE) break;
  }
  return out;
}

async function fetchByIds<T>(build: (ids: string[]) => Query, ids: string[]): Promise<T[] | null> {
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await build(ids.slice(i, i + 200));
    if (error) {
      console.error("admin overview lookup skipped:", error.message);
      return null;
    }
    out.push(...((data ?? []) as T[]));
  }
  return out;
}

export function utcDay(ms: number) {
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Read-only network overview for administrators: per-country counts for today, the last 7 and
 * the last 30 days (UTC), the current backlog, and daily bookings / completed sessions.
 */
export const getAdminOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // Regional admins see only their countries' rows and totals.
    const scope = await requireAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const nowMs = Date.now();
    const todayStart = Date.parse(`${utcDay(nowMs)}T00:00:00.000Z`);
    const starts: Record<OverviewWindow, number> = {
      today: todayStart,
      d7: todayStart - 6 * DAY_MS,
      d30: todayStart - 29 * DAY_MS,
    };
    const since = new Date(starts.d30).toISOString();

    const [countries, chargers, roles, reservations, cancelled, sessions, support, power] =
      await Promise.all([
        fetchAll<{ code: string; currency: string }>(() =>
          supabaseAdmin.from("countries").select("code,currency").order("code"),
        ),
        fetchAll<{
          id: string;
          country: string;
          approval_status: string;
          created_at: string;
          reviewed_at: string | null;
          is_demo: boolean;
          needs_rereview_at: string | null;
        }>(() =>
          supabaseAdmin
            .from("chargers")
            .select("id,country,approval_status,created_at,reviewed_at,is_demo,needs_rereview_at")
            .order("id"),
        ),
        fetchAll<{ user_id: string; role: string; created_at: string }>(() =>
          supabaseAdmin
            .from("user_roles")
            .select("user_id,role,created_at")
            .in("role", ["driver", "host"])
            .gte("created_at", since)
            .order("id"),
        ),
        fetchAll<{ charger_id: string; created_at: string }>(() =>
          supabaseAdmin
            .from("reservations")
            .select("charger_id,created_at")
            .gte("created_at", since)
            .order("id"),
        ),
        fetchAll<{ charger_id: string; updated_at: string }>(() =>
          supabaseAdmin
            .from("reservations")
            .select("charger_id,updated_at")
            .eq("status", "cancelled")
            .gte("updated_at", since)
            .order("id"),
        ),
        fetchAll<{
          charger_id: string;
          ended_at: string | null;
          started_at: string;
          metered_kwh: number | null;
          kwh_delivered: number | null;
          final_cost: number | null;
          total_cost: number | null;
        }>(() =>
          supabaseAdmin
            .from("charging_sessions")
            .select(
              "charger_id,ended_at,started_at,metered_kwh,kwh_delivered,final_cost,total_cost",
            )
            .eq("status", "settled")
            .gte("ended_at", since)
            .order("id"),
        ),
        fetchAll<{
          user_id: string | null;
          charger_id: string | null;
          status: string;
          via_assistant: boolean;
          created_at: string;
        }>(() =>
          supabaseAdmin
            .from("support_requests")
            .select("user_id,charger_id,status,via_assistant,created_at")
            .or(`status.eq.open,created_at.gte.${since}`)
            .order("id"),
        ),
        fetchAll<{ charger_id: string; reported_at: string }>(() =>
          supabaseAdmin
            .from("charger_power_status")
            .select("charger_id,reported_at")
            .order("charger_id"),
        ),
      ]);

    const userIds = [
      ...new Set([
        ...(roles ?? []).map((r) => r.user_id),
        ...(support ?? []).flatMap((s) => (s.user_id ? [s.user_id] : [])),
      ]),
    ];
    const profiles = userIds.length
      ? await fetchByIds<{ id: string; country: string | null }>(
          (ids) => supabaseAdmin.from("profiles").select("id,country").in("id", ids),
          userIds,
        )
      : [];
    const userCountry = new Map((profiles ?? []).map((p) => [p.id, p.country ?? UNKNOWN_COUNTRY]));
    const chargerCountry = new Map((chargers ?? []).map((c) => [c.id, c.country]));
    const byCharger = (id: string | null) => (id && chargerCountry.get(id)) || UNKNOWN_COUNTRY;
    const byUser = (id: string | null) => (id && userCountry.get(id)) || UNKNOWN_COUNTRY;

    const overview = new Map<string, CountryOverview>();
    const blank = <K extends string>(keys: readonly K[], available: (k: K) => boolean) =>
      Object.fromEntries(keys.map((k) => [k, available(k) ? 0 : null])) as Counts<K>;
    const source: Record<WindowMetric | NowMetric, unknown> = {
      new_drivers: roles,
      new_hosts: roles,
      chargers_pending: chargers,
      chargers_approved: chargers,
      chargers_rejected: chargers,
      bookings_made: reservations,
      bookings_cancelled: cancelled,
      sessions_completed: sessions,
      kwh: sessions,
      amount: sessions,
      escalations: support,
      pending_approvals: chargers,
      open_requests: support,
      stale_power: chargers && power,
    };
    const ready = (k: WindowMetric | NowMetric) => source[k] != null;
    const currencyOf = new Map((countries ?? []).map((c) => [c.code, c.currency]));
    const entry = (code: string) => {
      let e = overview.get(code);
      if (!e) {
        e = {
          code,
          currency: currencyOf.get(code) ?? null,
          windows: {
            today: blank(WINDOW_METRICS, ready),
            d7: blank(WINDOW_METRICS, ready),
            d30: blank(WINDOW_METRICS, ready),
          },
          now: blank(NOW_METRICS, ready),
        };
        overview.set(code, e);
      }
      return e;
    };
    for (const c of countries ?? []) entry(c.code);

    const add = (code: string, at: string | null | undefined, metric: WindowMetric, by = 1) => {
      const ms = at ? Date.parse(at) : NaN;
      if (!Number.isFinite(ms) || ms < starts.d30) return;
      const e = entry(code);
      for (const w of OVERVIEW_WINDOWS) {
        const cur = e.windows[w][metric];
        if (ms >= starts[w] && cur != null) e.windows[w][metric] = cur + by;
      }
    };
    const bump = (code: string, metric: NowMetric) => {
      const e = entry(code);
      const cur = e.now[metric];
      if (cur != null) e.now[metric] = cur + 1;
    };

    for (const r of roles ?? [])
      add(byUser(r.user_id), r.created_at, r.role === "host" ? "new_hosts" : "new_drivers");

    const lastReport = new Map((power ?? []).map((p) => [p.charger_id, Date.parse(p.reported_at)]));
    for (const c of chargers ?? []) {
      if (c.is_demo) continue;
      if (c.approval_status === "pending") {
        add(c.country, c.created_at, "chargers_pending");
        bump(c.country, "pending_approvals");
      } else if (c.approval_status === "approved") {
        add(c.country, c.reviewed_at, "chargers_approved");
        // Changed after approval: waits in the same approvals queue.
        if (c.needs_rereview_at) bump(c.country, "pending_approvals");
        const at = lastReport.get(c.id);
        if (power && (at == null || !Number.isFinite(at) || nowMs - at > POWER_FRESHNESS_MS))
          bump(c.country, "stale_power");
      } else if (c.approval_status === "rejected") {
        add(c.country, c.reviewed_at, "chargers_rejected");
      }
    }

    const daily = new Map<string, { bookings: number; sessions: number }>();
    const dailyByCountry = new Map<string, Map<string, { bookings: number; sessions: number }>>();
    const day = (code: string, at: string, key: "bookings" | "sessions") => {
      const ms = Date.parse(at);
      if (!Number.isFinite(ms) || ms < starts.d30) return;
      const d = utcDay(ms);
      if (!dailyByCountry.has(code)) dailyByCountry.set(code, new Map());
      for (const map of [daily, dailyByCountry.get(code)!]) {
        const p = map.get(d) ?? { bookings: 0, sessions: 0 };
        p[key]++;
        map.set(d, p);
      }
    };

    for (const r of reservations ?? []) {
      const code = byCharger(r.charger_id);
      add(code, r.created_at, "bookings_made");
      day(code, r.created_at, "bookings");
    }
    for (const r of cancelled ?? [])
      add(byCharger(r.charger_id), r.updated_at, "bookings_cancelled");
    for (const s of sessions ?? []) {
      const code = byCharger(s.charger_id);
      const at = s.ended_at ?? s.started_at;
      add(code, at, "sessions_completed");
      add(code, at, "kwh", Number(s.metered_kwh ?? s.kwh_delivered ?? 0) || 0);
      add(code, at, "amount", Number(s.final_cost ?? s.total_cost ?? 0) || 0);
      day(code, at, "sessions");
    }
    for (const s of support ?? []) {
      const code = s.charger_id ? byCharger(s.charger_id) : byUser(s.user_id);
      if (s.status === "open") bump(code, "open_requests");
      if (s.via_assistant) add(code, s.created_at, "escalations");
    }

    const series = (
      map: Map<string, { bookings: number; sessions: number }> | undefined,
    ): DailyPoint[] =>
      Array.from({ length: 30 }, (_, i) => {
        const date = utcDay(starts.d30 + i * DAY_MS);
        const p = map?.get(date);
        return {
          date,
          bookings: reservations ? (p?.bookings ?? 0) : null,
          sessions: sessions ? (p?.sessions ?? 0) : null,
        };
      });

    const list = [...overview.values()].sort((a, b) =>
      a.code === UNKNOWN_COUNTRY
        ? 1
        : b.code === UNKNOWN_COUNTRY
          ? -1
          : a.code.localeCompare(b.code),
    );
    const shown = scope === null ? list : list.filter((c) => inScope(scope, c.code));
    const shownDaily =
      scope === null
        ? series(daily)
        : series(
            shown.reduce((sum, c) => {
              for (const [d, p] of dailyByCountry.get(c.code) ?? []) {
                const cur = sum.get(d) ?? { bookings: 0, sessions: 0 };
                sum.set(d, { bookings: cur.bookings + p.bookings, sessions: cur.sessions + p.sessions });
              }
              return sum;
            }, new Map<string, { bookings: number; sessions: number }>()),
          );
    return {
      generatedAt: new Date(nowMs).toISOString(),
      countries: shown,
      daily: shownDaily,
      dailyByCountry: Object.fromEntries(
        shown.map((c) => [c.code, series(dailyByCountry.get(c.code))]),
      ) as Record<string, DailyPoint[]>,
      skipped: (Object.keys(source) as (WindowMetric | NowMetric)[]).filter((k) => !ready(k)),
    };
  });
