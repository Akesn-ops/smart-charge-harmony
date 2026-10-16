import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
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
import { DIRECT, REFERRAL, getAdminGrowth, type GrowthDay } from "@/lib/growth.functions";
import { APP_NAME } from "@/lib/brand";
import { formatDateTime } from "@/lib/format-date";
import { friendlyError } from "@/lib/errors";

export const Route = createFileRoute("/_authenticated/admin/growth")({
  head: () => ({
    meta: [
      { title: `Growth | ${APP_NAME}` },
      {
        name: "description",
        content: "Sign-ups and listed chargers by campaign source for administrators.",
      },
      { property: "og:title", content: `Growth | ${APP_NAME}` },
      { property: "og:description", content: "Sign-ups and listed chargers by campaign source." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminGrowth,
});

type Growth = Awaited<ReturnType<typeof getAdminGrowth>>;

function csvCell(v: string | number | boolean | null) {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const sourceKey = (s: string) => (s === DIRECT ? "direct" : s === REFERRAL ? "referral" : s);

function buildCsv(g: Growth) {
  const row = (...cells: (string | number | boolean | null)[]) => cells.map(csvCell).join(",");
  const lines = [
    row(
      "section",
      "date",
      "source",
      "medium",
      "campaign",
      "ref_code",
      "invited_by_user",
      "users",
      "drivers",
      "hosts",
      "listed",
      "approved",
      "listed_30d",
      "approved_30d",
    ),
  ];
  for (const d of g.daily)
    lines.push(
      row(
        "signups_daily",
        d.date,
        "",
        "",
        "",
        "",
        "",
        d.drivers + d.hosts,
        d.drivers,
        d.hosts,
        "",
        "",
        "",
        "",
      ),
    );
  for (const s of g.bySource)
    lines.push(
      row(
        "signups_by_source",
        "",
        sourceKey(s.source),
        s.medium,
        s.campaign,
        "",
        "",
        s.users,
        s.drivers,
        s.hosts,
        "",
        "",
        "",
        "",
      ),
    );
  for (const r of g.byRef)
    lines.push(
      row(
        "signups_by_ref",
        "",
        "",
        "",
        "",
        r.code,
        r.invited_by_user,
        r.users,
        r.drivers,
        r.hosts,
        "",
        "",
        "",
        "",
      ),
    );
  for (const c of g.chargersBySource)
    lines.push(
      row(
        "chargers_by_host_source",
        "",
        sourceKey(c.source),
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        c.listed,
        c.approved,
        c.listed_30d,
        c.approved_30d,
      ),
    );
  return lines.join("\n") + "\n";
}

function downloadCsv(g: Growth) {
  const blob = new Blob([buildCsv(g)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `growth-${g.generatedAt.slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function AdminGrowth() {
  const { t } = useTranslation();
  const fn = useServerFn(getAdminGrowth);
  const q = useQuery({ queryKey: ["admin-growth"], queryFn: () => fn(), retry: false });
  const label = (s: string) =>
    s === DIRECT ? t("growth.direct") : s === REFERRAL ? t("growth.referral") : s;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader role="host" />
      <main className="admin-screen mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <div className="admin-page-heading grid min-w-0 gap-4 sm:flex sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className="font-display text-3xl font-extrabold uppercase">{t("growth.title")}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("growth.subtitle")}
              {q.data && (
                <>
                  {" "}
                  · <bdi>{formatDateTime(q.data.generatedAt)}</bdi>
                </>
              )}
            </p>
          </div>
          {q.data && (
            <Button variant="outline" onClick={() => downloadCsv(q.data)}>
              {t("admin_overview.download_csv")}
            </Button>
          )}
        </div>

        {q.isError && (
          <p
            role="alert"
            className="mt-6 rounded-2xl border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive"
          >
            {/not authorized/i.test(q.error.message)
              ? t("admin.not_admin")
              : friendlyError(q.error, t)}
          </p>
        )}
        {q.isPending && (
          <p className="mt-6 text-sm text-muted-foreground">{t("admin_overview.loading")}</p>
        )}

        {q.data && (
          <>
            <div className="admin-totals mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Stat label={t("growth.users")} value={q.data.totals.users} />
              <Stat label={t("growth.drivers")} value={q.data.totals.drivers} />
              <Stat label={t("growth.hosts")} value={q.data.totals.hosts} />
            </div>

            <section className="mt-8 rounded-2xl border border-border bg-card p-4">
              <h2 className="font-display text-xl font-extrabold uppercase">
                {t("growth.daily_title")}
              </h2>
              <DailyChart data={q.data.daily} />
            </section>

            <Table
              title={t("growth.by_source")}
              head={[
                t("growth.source"),
                t("growth.medium"),
                t("growth.campaign"),
                t("growth.users"),
                t("growth.drivers"),
                t("growth.hosts"),
              ]}
              rows={q.data.bySource.map((s) => [
                label(s.source),
                s.medium || "—",
                s.campaign || "—",
                s.users,
                s.drivers,
                s.hosts,
              ])}
              empty={t("growth.empty")}
            />

            <Table
              title={t("growth.by_ref")}
              head={[
                t("growth.ref_code"),
                t("growth.ref_owner"),
                t("growth.users"),
                t("growth.drivers"),
                t("growth.hosts"),
              ]}
              rows={q.data.byRef.map((r) => [
                <bdi key="c" dir="ltr">
                  {r.code}
                </bdi>,
                r.invited_by_user ? t("growth.invited_by_user") : t("growth.unknown_code"),
                r.users,
                r.drivers,
                r.hosts,
              ])}
              empty={t("growth.empty")}
            />

            <Table
              title={t("growth.chargers_title")}
              head={[
                t("growth.source"),
                t("growth.listed"),
                t("growth.approved"),
                t("growth.listed_30d"),
                t("growth.approved_30d"),
              ]}
              rows={q.data.chargersBySource.map((c) => [
                label(c.source),
                c.listed,
                c.approved,
                c.listed_30d,
                c.approved_30d,
              ])}
              empty={t("growth.empty")}
            />
            <p className="mt-4 text-xs text-muted-foreground">{t("growth.note")}</p>
          </>
        )}
      </main>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="font-mono text-[11px] font-bold uppercase">{label}</div>
      <div className="mt-1 font-display text-3xl font-extrabold" dir="ltr">
        {value}
      </div>
    </div>
  );
}

function Table({
  title,
  head,
  rows,
  empty,
}: {
  title: string;
  head: string[];
  rows: ReactNode[][];
  empty: string;
}) {
  return (
    <section className="mt-8 overflow-x-auto rounded-2xl border border-border bg-card">
      <h2 className="border-b border-border px-4 py-3 font-display text-lg font-extrabold uppercase">
        {title}
      </h2>
      {rows.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <table className="admin-growth-table w-full text-sm">
          <thead>
            <tr className="border-b border-border font-mono text-[11px] uppercase text-muted-foreground">
              {head.map((h, i) => (
                <th key={h} className={`px-4 py-2 ${i === 0 ? "text-start" : "text-end"}`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-border last:border-0">
                {r.map((cell, j) => (
                  <td
                    key={j}
                    data-label={head[j]}
                    className={`px-4 py-2 ${j === 0 ? "text-start" : "text-end"} ${typeof cell === "number" ? "tabular-nums" : ""}`}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function DailyChart({ data }: { data: GrowthDay[] }) {
  const { t } = useTranslation();
  const config = {
    drivers: { label: t("growth.drivers"), color: "var(--primary)" },
    hosts: { label: t("growth.hosts"), color: "var(--foreground)" },
  } satisfies ChartConfig;
  return (
    <ChartContainer config={config} className="mt-4 aspect-auto h-64 w-full" dir="ltr">
      <BarChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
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
        <Bar dataKey="drivers" stackId="s" fill="var(--color-drivers)" />
        <Bar dataKey="hosts" stackId="s" fill="var(--color-hosts)" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ChartContainer>
  );
}
