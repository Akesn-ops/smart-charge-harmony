import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Bar, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from "recharts";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  getAdminOverview,
  NOW_METRICS,
  OVERVIEW_WINDOWS,
  UNKNOWN_COUNTRY,
  WINDOW_METRICS,
  type CountryOverview,
  type DailyPoint,
  type NowMetric,
  type WindowMetric,
} from "@/lib/admin-overview.functions";
import { getAccountCountries } from "@/lib/countries.functions";
import { formatUsd } from "@/lib/country";
import { APP_NAME } from "@/lib/brand";
import { formatDate, formatDateTime } from "@/lib/format-date";
import { adminHostLeadCounts } from "@/lib/host-leads.functions";
import { useCountry } from "@/components/CountryProvider";
import { adminWalletInterestCounts } from "@/lib/wallet-interest.functions";
import { getAdminHealth, HEALTH_CHECKS, type HealthCheck } from "@/lib/admin-health.functions";
import { getAccountDeletionLog } from "@/lib/account-data.functions";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({
    meta: [
      { title: `Admin overview | ${APP_NAME}` },
      {
        name: "description",
        content: "Read-only daily overview of the charging network for administrators.",
      },
      { property: "og:title", content: `Admin overview | ${APP_NAME}` },
      {
        property: "og:description",
        content: "Daily network numbers per country for administrators.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminOverview,
});

const ALL = "__all";

/** Existing admin lists behind each number; metrics without a list are shown as plain values. */
const LINKS: Partial<
  Record<WindowMetric | NowMetric, "/admin/chargers" | "/admin/support" | "/admin/payments">
> = {
  chargers_pending: "/admin/chargers",
  pending_approvals: "/admin/chargers",
  open_requests: "/admin/support",
  escalations: "/admin/support",
  sessions_completed: "/admin/payments",
  amount: "/admin/payments",
};

type Overview = Awaited<ReturnType<typeof getAdminOverview>>;

function sumNullable(values: (number | null)[]) {
  return values.some((v) => v == null) ? null : values.reduce<number>((a, v) => a + (v ?? 0), 0);
}

/** Combines every country into one row; amounts stay split by currency because they cannot be added. */
function combine(rows: CountryOverview[]) {
  const windows = Object.fromEntries(
    OVERVIEW_WINDOWS.map((w) => [
      w,
      Object.fromEntries(
        WINDOW_METRICS.map((m) => [m, sumNullable(rows.map((r) => r.windows[w][m]))]),
      ),
    ]),
  ) as CountryOverview["windows"];
  const now = Object.fromEntries(
    NOW_METRICS.map((m) => [m, sumNullable(rows.map((r) => r.now[m]))]),
  ) as CountryOverview["now"];
  const amounts = Object.fromEntries(
    OVERVIEW_WINDOWS.map((w) => {
      const byCurrency = new Map<string, number>();
      for (const r of rows) {
        const v = r.windows[w].amount;
        if (v) byCurrency.set(r.currency ?? "USD", (byCurrency.get(r.currency ?? "USD") ?? 0) + v);
      }
      return [w, [...byCurrency.entries()]];
    }),
  ) as Record<(typeof OVERVIEW_WINDOWS)[number], [string, number][]>;
  return { windows, now, amounts };
}

function csvCell(v: string | number | null) {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function buildCsv(data: Overview) {
  const lines = [["period", "country", "metric", "value", "currency"].join(",")];
  const periods = { today: "today", d7: "last_7_days", d30: "last_30_days" } as const;
  for (const c of data.countries) {
    for (const m of NOW_METRICS)
      lines.push(["now", c.code, m, c.now[m], ""].map(csvCell).join(","));
    for (const w of OVERVIEW_WINDOWS) {
      for (const m of WINDOW_METRICS) {
        const v = c.windows[w][m];
        lines.push(
          [
            periods[w],
            c.code,
            m,
            v == null ? null : m === "kwh" || m === "amount" ? Number(v.toFixed(2)) : v,
            m === "amount" ? (c.currency ?? "") : "",
          ]
            .map(csvCell)
            .join(","),
        );
      }
    }
  }
  for (const c of data.countries) {
    for (const p of data.dailyByCountry[c.code] ?? []) {
      lines.push([p.date, c.code, "bookings_made", p.bookings, ""].map(csvCell).join(","));
      lines.push([p.date, c.code, "sessions_completed", p.sessions, ""].map(csvCell).join(","));
    }
  }
  return lines.join("\n") + "\n";
}

function downloadCsv(data: Overview) {
  const blob = new Blob([buildCsv(data)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `admin-overview-${data.generatedAt.slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function AdminOverview() {
  const { t, i18n } = useTranslation();
  const fn = useServerFn(getAdminOverview);
  const countriesFn = useServerFn(getAccountCountries);
  const q = useQuery({
    queryKey: ["admin-overview"],
    queryFn: () => fn(),
    retry: false,
    refetchInterval: 5 * 60_000,
  });
  const names = useQuery({
    queryKey: ["admin-countries"],
    queryFn: () => countriesFn(),
    enabled: q.isSuccess,
  });
  const [country, setCountry] = useState<string>(ALL);

  const nameOf = (code: string) => {
    if (code === UNKNOWN_COUNTRY) return t("admin_overview.unknown_country");
    const row = names.data?.find((c) => c.code === code);
    return row ? (row.names[i18n.language] ?? row.names.en ?? code) : code;
  };

  const totals = useMemo(() => (q.data ? combine(q.data.countries) : null), [q.data]);
  const selected = q.data?.countries.find((c) => c.code === country);
  const series: DailyPoint[] =
    (country === ALL ? q.data?.daily : q.data?.dailyByCountry[country]) ?? [];

  const pending = totals?.now.pending_approvals ?? null;
  const open = totals?.now.open_requests ?? null;
  const stale = totals?.now.stale_power ?? null;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader role="host" />
      <main className="admin-screen mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <div className="admin-page-heading grid min-w-0 gap-4 sm:flex sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className="font-display text-3xl font-extrabold uppercase">
              {t("admin_overview.title")}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("admin_overview.subtitle")}
              {q.data && (
                <>
                  {" "}
                  · <bdi>{formatDateTime(q.data.generatedAt)}</bdi>
                </>
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link to="/admin/growth">{t("growth.nav")}</Link>
            </Button>
            {q.data && (
              <Button variant="outline" onClick={() => downloadCsv(q.data)}>
                {t("admin_overview.download_csv")}
              </Button>
            )}
          </div>
        </div>

        {q.isError && (
          <p className="mt-6 rounded-2xl border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
            {t("admin.not_admin")}
          </p>
        )}
        {q.isPending && (
          <p className="mt-6 text-sm text-muted-foreground">{t("admin_overview.loading")}</p>
        )}

        {q.data && totals && (
          <>
            <div className="admin-urgent mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Alert
                to="/admin/chargers"
                label={t("admin_overview.pending_approvals")}
                value={pending}
                urgent
              />
              <Alert
                to="/admin/support"
                label={t("admin_overview.open_requests")}
                value={open}
                urgent
              />
              <Alert label={t("admin_overview.stale_power")} value={stale} />
            </div>

            {q.data.skipped.length > 0 && (
              <p className="mt-4 text-xs text-muted-foreground">
                {t("admin_overview.skipped")}:{" "}
                {q.data.skipped.map((m) => t(`admin_overview.${m}`)).join(", ")}
              </p>
            )}

            <label className="mt-8 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-sm">
              <span className="font-mono text-[11px] font-bold uppercase">
                {t("admin_overview.country")}
              </span>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="rounded-xl border border-border bg-background px-3 py-2 text-sm"
              >
                <option value={ALL}>{t("admin_overview.all_countries")}</option>
                {q.data.countries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {nameOf(c.code)}
                  </option>
                ))}
              </select>
            </label>

            <section className="mt-4 overflow-x-auto rounded-2xl border border-border bg-card">
              <MetricsTable
                row={
                  selected ?? {
                    code: ALL,
                    currency: null,
                    windows: totals.windows,
                    now: totals.now,
                  }
                }
                amounts={selected ? null : totals.amounts}
              />
            </section>

            <section className="mt-8 rounded-2xl border border-border bg-card p-4">
              <h2 className="font-display text-xl font-extrabold uppercase">
                {t("admin_overview.chart_title")}
              </h2>
              <DailyChart data={series} />
            </section>

            {country === ALL && q.data.countries.length > 1 && (
              <section className="mt-8 space-y-6">
                {q.data.countries.map((c) => (
                  <div
                    key={c.code}
                    className="overflow-x-auto rounded-2xl border border-border bg-card"
                  >
                    <h2 className="border-b border-border px-4 py-3 font-display text-lg font-extrabold uppercase">
                      {nameOf(c.code)}
                    </h2>
                    <MetricsTable row={c} amounts={null} />
                  </div>
                ))}
              </section>
            )}
          </>
        )}
        {q.isSuccess && <HostLeadsCard />}
        {q.isSuccess && <WalletInterestCard />}
        {q.isSuccess && <HealthCard />}
        {q.isSuccess && <DeletionLog />}
      </main>
    </div>
  );
}

/** Host leads waiting for a call, per country; links to the leads list. */
function HostLeadsCard() {
  const { t, i18n } = useTranslation();
  const { countries } = useCountry();
  const fn = useServerFn(adminHostLeadCounts);
  const q = useQuery({ queryKey: ["admin-host-lead-counts"], queryFn: () => fn(), retry: false, refetchInterval: 5 * 60_000 });
  if (!q.data) return null;
  const lang = i18n.language.slice(0, 2);
  const nameOf = (code: string) => countries.find(c => c.code === code)?.names[lang] ?? code;
  const entries = Object.entries(q.data.newByCountry);
  return (
    <section className="mt-8 rounded-2xl border border-border bg-card p-4">
      <h2 className="font-display text-xl font-extrabold uppercase">{t("host_lead.admin_title")}</h2>
      <Link to="/admin/leads" className={`mt-3 flex items-center justify-between gap-3 rounded-lg border p-3 hover:opacity-90 ${(q.data.byStatus.new ?? 0) > 0 ? "border-destructive" : "border-border"}`}>
        <span className="min-w-0 text-sm">{t("host_lead.waiting")}</span>
        <span className="font-display text-2xl font-extrabold tabular-nums" dir="ltr">{q.data.byStatus.new ?? 0}</span>
      </Link>
      {entries.length > 0 && <ul className="mt-2 flex flex-wrap gap-2 text-sm">{entries.map(([code, n]) => <li key={code} className="rounded-lg border border-border px-2 py-1">{nameOf(code)}: <bdi>{n}</bdi></li>)}</ul>}
      <p className="mt-2 text-xs text-muted-foreground">{t("host_lead.total", { count: q.data.total })}</p>
    </section>
  );
}

/** People who asked to be told when in-app payments open, per country. */
function WalletInterestCard() {
  const { t, i18n } = useTranslation();
  const { countries } = useCountry();
  const fn = useServerFn(adminWalletInterestCounts);
  const q = useQuery({ queryKey: ["admin-wallet-interest"], queryFn: () => fn(), retry: false, refetchInterval: 5 * 60_000 });
  if (!q.data) return null;
  const lang = i18n.language.slice(0, 2);
  const nameOf = (code: string) => countries.find(c => c.code === code)?.names[lang] ?? code;
  const entries = Object.entries(q.data.byCountry);
  return (
    <section className="mt-8 rounded-2xl border border-border bg-card p-4">
      <h2 className="font-display text-xl font-extrabold uppercase">{t("wallet_soon.admin_title")}</h2>
      {entries.length === 0 && <p className="mt-2 text-sm text-muted-foreground">0</p>}
      <ul className="mt-2 flex flex-wrap gap-2 text-sm">
        {entries.map(([code, n]) => (
          <li key={code} className="rounded-lg border border-border px-2 py-1">
            {nameOf(code)}: {t("wallet_soon.admin_drivers")} <bdi>{n.driver}</bdi> · {t("wallet_soon.admin_hosts")} <bdi>{n.host}</bdi>
          </li>
        ))}
      </ul>
    </section>
  );
}

const HEALTH_LINKS: Partial<Record<HealthCheck, "/admin/chargers" | "/admin/support" | "/admin/payments">> = {
  no_photo: "/admin/chargers",
  no_payment_method: "/admin/chargers",
  stale_power: "/admin/chargers",
  unpaid_sessions: "/admin/payments",
  unanswered_requests: "/admin/support",
};

/** Things that need a look today; counts only, read-only. */
function HealthCard() {
  const { t } = useTranslation();
  const fn = useServerFn(getAdminHealth);
  const q = useQuery({
    queryKey: ["admin-health"],
    queryFn: () => fn(),
    retry: false,
    refetchInterval: 5 * 60_000,
  });
  if (!q.data) return null;
  return (
    <section className="mt-8 rounded-2xl border border-border bg-card p-4">
      <h2 className="font-display text-xl font-extrabold uppercase">{t("admin_health.title")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t("admin_health.note")}</p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {HEALTH_CHECKS.map((k) => {
          const value = q.data.counts[k];
          const row = (
            <>
              <span className="min-w-0 text-sm">{t(`admin_health.${k}`)}</span>
              <span className="font-display text-2xl font-extrabold tabular-nums" dir="ltr">
                {value ?? "—"}
              </span>
            </>
          );
          const cls = `flex items-center justify-between gap-3 rounded-lg border p-3 ${(value ?? 0) > 0 ? "border-destructive" : "border-border"}`;
          const to = HEALTH_LINKS[k];
          return (
            <li key={k}>
              {to ? (
                <Link to={to} className={`${cls} hover:opacity-90`}>
                  {row}
                </Link>
              ) : (
                <div className={cls}>{row}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Account deletions per day: dates and counts only, no identities are stored. */
function DeletionLog() {
  const { t } = useTranslation();
  const fn = useServerFn(getAccountDeletionLog);
  const q = useQuery({ queryKey: ["admin-account-deletions"], queryFn: () => fn(), retry: false });
  if (!q.data) return null;
  return (
    <section className="mt-8 rounded-2xl border border-border bg-card p-4">
      <h2 className="font-display text-xl font-extrabold uppercase">
        {t("admin_overview.deletions_title")}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">{t("admin_overview.deletions_note")}</p>
      {q.data.total === 0 ? (
        <p className="mt-3 text-sm">{t("admin_overview.deletions_empty")}</p>
      ) : (
        <>
          <p className="mt-3 text-sm font-semibold">
            {t("admin_overview.deletions_total", { count: q.data.total })}
          </p>
          <ul className="mt-2 grid gap-1 font-mono text-sm sm:grid-cols-2">
            {q.data.byDay.slice(0, 30).map((d) => (
              <li key={d.date} className="flex justify-between gap-4 border-b border-border py-1">
                <bdi>{formatDate(`${d.date}T12:00:00Z`)}</bdi>
                <span>{d.count}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function Alert({
  to,
  label,
  value,
  urgent,
}: {
  to?: "/admin/chargers" | "/admin/support";
  label: string;
  value: number | null;
  urgent?: boolean;
}) {
  const strong = urgent && (value ?? 0) > 0;
  const cls = `admin-alert block rounded-lg border p-4 ${strong ? "border-destructive bg-destructive text-destructive-foreground" : "border-border bg-card"}`;
  const body = (
    <>
      <div className="font-mono text-[11px] font-bold uppercase">{label}</div>
      <div className="admin-stat-value mt-1 font-display text-3xl font-extrabold" dir="ltr">
        {value ?? "—"}
      </div>
    </>
  );
  return to ? (
    <Link to={to} className={`${cls} transition-opacity hover:opacity-90`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function MetricsTable({
  row,
  amounts,
}: {
  row: CountryOverview;
  amounts: Record<(typeof OVERVIEW_WINDOWS)[number], [string, number][]> | null;
}) {
  const { t } = useTranslation();
  const show = (m: WindowMetric, v: number | null, w: (typeof OVERVIEW_WINDOWS)[number]) => {
    if (v == null) return "—";
    if (m === "kwh") return v.toFixed(1);
    if (m === "amount") {
      if (amounts)
        return amounts[w].length
          ? amounts[w].map(([cur, n]) => formatUsd(n, cur)).join(" · ")
          : formatUsd(0);
      return formatUsd(v, row.currency ?? undefined);
    }
    return String(v);
  };
  return (
    <table className="admin-metrics w-full text-sm">
      <thead>
        <tr className="border-b border-border text-start font-mono text-[11px] uppercase text-muted-foreground">
          <th className="px-4 py-2 text-start">{t("admin_overview.metric")}</th>
          {OVERVIEW_WINDOWS.map((w) => (
            <th key={w} className="px-4 py-2 text-end">
              {t(`admin_overview.${w}`)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {NOW_METRICS.map((m) => (
          <tr key={m} className="border-b border-border bg-surface/50 last:border-0">
            <td className="px-4 py-2">
              {t(`admin_overview.${m}`)}{" "}
              <span className="font-mono text-[10px] uppercase text-muted-foreground">
                · {t("admin_overview.now")}
              </span>
            </td>
            <td
              colSpan={OVERVIEW_WINDOWS.length}
              className="px-4 py-2 text-end tabular-nums"
              dir="ltr"
            >
              <Cell to={LINKS[m]}>{row.now[m] ?? "—"}</Cell>
            </td>
          </tr>
        ))}
        {WINDOW_METRICS.map((m) => (
          <tr key={m} className="border-b border-border last:border-0">
            <td className="px-4 py-2">{t(`admin_overview.${m}`)}</td>
            {OVERVIEW_WINDOWS.map((w) => (
              <td key={w} className="px-4 py-2 text-end tabular-nums" data-label={t(`admin_overview.${w}`)} dir="ltr">
                <Cell to={LINKS[m]}>{show(m, row.windows[w][m], w)}</Cell>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Cell({
  to,
  children,
}: {
  to?: "/admin/chargers" | "/admin/support" | "/admin/payments";
  children: ReactNode;
}) {
  return to ? (
    <Link to={to} className="font-semibold text-primary underline-offset-2 hover:underline">
      {children}
    </Link>
  ) : (
    <>{children}</>
  );
}

function DailyChart({ data }: { data: DailyPoint[] }) {
  const { t } = useTranslation();
  const config = {
    bookings: { label: t("admin_overview.bookings_made"), color: "var(--primary)" },
    sessions: { label: t("admin_overview.sessions_completed"), color: "var(--foreground)" },
  } satisfies ChartConfig;
  return (
    <ChartContainer config={config} className="mt-4 aspect-auto h-64 w-full" dir="ltr">
      <ComposedChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="date"
          tickLine={false}
          axisLine={false}
          minTickGap={24}
          tickFormatter={(d: string) => d.slice(5)}
        />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <ChartLegend content={<ChartLegendContent />} />
        <Bar dataKey="bookings" fill="var(--color-bookings)" radius={[3, 3, 0, 0]} />
        <Line
          dataKey="sessions"
          stroke="var(--color-sessions)"
          strokeWidth={2}
          dot={false}
          type="monotone"
        />
      </ComposedChart>
    </ChartContainer>
  );
}
