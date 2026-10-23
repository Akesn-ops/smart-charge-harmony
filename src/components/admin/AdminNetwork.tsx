import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { Bar, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from "recharts";
import { getAdminOverview, NOW_METRICS, OVERVIEW_WINDOWS, WINDOW_METRICS, UNKNOWN_COUNTRY, type WindowMetric } from "@/lib/admin-overview.functions";
import { getAdminGrowth, DIRECT, REFERRAL } from "@/lib/growth.functions";
import { listAdminPaymentSessions } from "@/lib/payment-admin.functions";
import { getAdminHealth, HEALTH_CHECKS } from "@/lib/admin-health.functions";
import { adminWalletInterestCounts } from "@/lib/wallet-interest.functions";
import { getAccountDeletionLog } from "@/lib/account-data.functions";
import { formatUsd } from "@/lib/country";
import { formatDate } from "@/lib/format-date";
import { useCountry } from "@/components/CountryProvider";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { ListSkeleton } from "@/components/ListSkeleton";
import { LoadError } from "@/components/LoadError";

function download(name: string, rows: unknown[][]) {
  const cell = (v: unknown) => { const s = v == null ? "" : String(v); return `"${s.replace(/"/g, '""')}"`; };
  const url = URL.createObjectURL(new Blob([rows.map(row => row.map(cell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}

export function AdminNetwork() {
  const { t, i18n } = useTranslation();
  const { countries } = useCountry();
  const [country, setCountry] = useState("");
  const overviewFn = useServerFn(getAdminOverview);
  const growthFn = useServerFn(getAdminGrowth);
  const paymentsFn = useServerFn(listAdminPaymentSessions);
  const healthFn = useServerFn(getAdminHealth);
  const interestFn = useServerFn(adminWalletInterestCounts);
  const deletionFn = useServerFn(getAccountDeletionLog);
  const overview = useQuery({ queryKey: ["admin-overview"], queryFn: () => overviewFn(), retry: false, refetchInterval: 300000 });
  const growth = useQuery({ queryKey: ["admin-growth"], queryFn: () => growthFn(), retry: false });
  const payments = useQuery({ queryKey: ["admin-payment-sessions"], queryFn: () => paymentsFn(), retry: false });
  const health = useQuery({ queryKey: ["admin-health"], queryFn: () => healthFn(), retry: false });
  const interest = useQuery({ queryKey: ["admin-wallet-interest"], queryFn: () => interestFn(), retry: false });
  const deletion = useQuery({ queryKey: ["admin-account-deletions"], queryFn: () => deletionFn(), retry: false });
  const rows = overview.data?.countries.filter(c => !country || c.code === country) ?? [];
  const sum = (metric: WindowMetric, window: "today" | "d7" | "d30" = "today") => {
    if (!rows.length || rows.some(c => c.windows[window][metric] == null)) return null;
    return rows.reduce((n, c) => n + (c.windows[window][metric] ?? 0), 0);
  };
  const series = country ? overview.data?.dailyByCountry[country] : overview.data?.daily;
  const nameOf = (code: string) => countries.find(c => c.code === code)?.names[i18n.language] ?? countries.find(c => c.code === code)?.names.en ?? code;
  const source = (s: string) => s === DIRECT ? t("growth.direct") : s === REFERRAL ? t("growth.referral") : s;
  const config = { bookings: { label: t("admin_overview.bookings_made"), color: "var(--primary)" }, sessions: { label: t("admin_overview.sessions_completed"), color: "var(--foreground)" } } satisfies ChartConfig;
  const exportOverview = () => {
    if (!overview.data) return;
    const csv: unknown[][] = [["period", "country", "metric", "value", "currency"]];
    for (const c of overview.data.countries) {
      for (const m of NOW_METRICS) csv.push(["now", c.code, m, c.now[m], ""]);
      for (const w of OVERVIEW_WINDOWS) for (const m of WINDOW_METRICS) csv.push([w, c.code, m, c.windows[w][m], m === "amount" ? c.currency : ""]);
      for (const d of overview.data.dailyByCountry[c.code] ?? []) { csv.push([d.date, c.code, "bookings_made", d.bookings, ""]); csv.push([d.date, c.code, "sessions_completed", d.sessions, ""]); }
    }
    download("admin-overview.csv", csv);
  };
  const exportGrowth = () => {
    const g = growth.data; if (!g) return;
    download("growth.csv", [["section", "date", "source", "medium", "campaign", "ref_code", "invited_by_user", "users", "drivers", "hosts", "listed", "approved", "listed_30d", "approved_30d"],
      ...g.daily.map(d => ["signups_daily", d.date, "", "", "", "", "", d.drivers + d.hosts, d.drivers, d.hosts]),
      ...g.bySource.map(s => ["signups_by_source", "", source(s.source), s.medium, s.campaign, "", "", s.users, s.drivers, s.hosts]),
      ...g.byRef.map(r => ["signups_by_ref", "", "", "", "", r.code, r.invited_by_user, r.users, r.drivers, r.hosts]),
      ...g.chargersBySource.map(c => ["chargers_by_host_source", "", source(c.source), "", "", "", "", "", "", "", c.listed, c.approved, c.listed_30d, c.approved_30d])]);
  };
  return <main className="admin-screen mx-auto w-full max-w-5xl flex-1 px-4 py-6 lg:py-10">
    <div className="flex items-center justify-between gap-3"><h1 className="font-display text-3xl font-bold">{t("admin_space.network")}</h1><select aria-label={t("admin_overview.country")} value={country} onChange={e => setCountry(e.target.value)} className="max-w-44 border border-input bg-background px-3"><option value="">{t("admin_overview.all_countries")}</option>{overview.data?.countries.filter(c => c.code !== UNKNOWN_COUNTRY).map(c => <option key={c.code} value={c.code}>{nameOf(c.code)}</option>)}</select></div>
    {overview.isPending && <div className="mt-6"><ListSkeleton rows={2} /></div>}
    {overview.isError && <LoadError className="mt-6" error={overview.error} onRetry={() => void overview.refetch()} />}
    {overview.data && <>
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">{["bookings_made", "sessions_completed", "new_drivers", "new_hosts"].map(m => <Metric key={m} label={t(`admin_overview.${m}`)} value={sum(m as WindowMetric)} />)}</div>
      <section className="mt-8"><h2 className="text-base font-semibold">{t("admin_overview.chart_title")}</h2><ChartContainer config={config} className="mt-4 h-56 w-full aspect-auto" dir="ltr"><ComposedChart data={series ?? []} margin={{ left: 0, right: 8, top: 8 }}><CartesianGrid vertical={false} /><XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={30} tickFormatter={(d: string) => d.slice(5)} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} /><ChartTooltip content={<ChartTooltipContent />} /><ChartLegend content={<ChartLegendContent />} /><Bar dataKey="bookings" fill="var(--color-bookings)" radius={[3, 3, 0, 0]} /><Line dataKey="sessions" stroke="var(--color-sessions)" strokeWidth={2} dot={false} type="monotone" /></ComposedChart></ChartContainer></section>
      <Accordion type="single" collapsible className="mt-6"><AccordionItem value="overview"><AccordionTrigger className="text-start">{t("admin_overview.metric")}</AccordionTrigger><AccordionContent><div className="space-y-5">{rows.filter(c => c.code !== UNKNOWN_COUNTRY).map(c => <section key={c.code}><h3 className="text-sm font-semibold">{nameOf(c.code)}</h3>{NOW_METRICS.map(m => <KnownRow key={m} label={t(`admin_overview.${m}`)} value={c.now[m]} />)}{WINDOW_METRICS.map(m => {
        const v = c.windows.today[m]; if (v == null) return null;
        return <div key={m} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-b border-border py-3"><span className="text-sm">{t(`admin_overview.${m}`)}</span><span className="text-sm tabular-nums"><bdi>{m === "amount" ? formatUsd(v, c.currency ?? undefined) : m === "kwh" ? v.toFixed(1) : v}</bdi><span className="mt-1 hidden text-xs text-muted-foreground lg:block">{OVERVIEW_WINDOWS.slice(1).map(w => c.windows[w][m] == null ? null : <span key={w} className="ms-3">{t(`admin_overview.${w}`)}: <bdi>{m === "amount" ? formatUsd(c.windows[w][m] ?? 0, c.currency ?? undefined) : c.windows[w][m]}</bdi></span>)}</span></span></div>;
      })}</section>)}</div><Button variant="outline" className="mt-4" onClick={exportOverview}>{t("admin_overview.download_csv")}</Button></AccordionContent></AccordionItem></Accordion>
    </>}
    <section className="mt-8"><h2 className="text-base font-semibold">{t("growth.nav")}</h2>{growth.isError && <LoadError className="mt-4" error={growth.error} onRetry={() => void growth.refetch()} />}{growth.data && <><div className="mt-3 grid grid-cols-3 gap-2"><Metric label={t("growth.users")} value={growth.data.totals.users} /><Metric label={t("growth.drivers")} value={growth.data.totals.drivers} /><Metric label={t("growth.hosts")} value={growth.data.totals.hosts} /></div><Accordion type="single" collapsible><AccordionItem value="growth"><AccordionTrigger className="text-start">{t("admin_space.details")}</AccordionTrigger><AccordionContent><DataRows title={t("growth.by_source")} rows={growth.data.bySource.map(s => [source(s.source), <>{s.users}<span className="hidden lg:inline"> · {t("growth.drivers")}: {s.drivers} · {t("growth.hosts")}: {s.hosts}{s.medium && ` · ${s.medium}`}{s.campaign && ` · ${s.campaign}`}</span></>])} /><DataRows title={t("growth.by_ref")} rows={growth.data.byRef.map(r => [r.code, <>{r.users}<span className="hidden lg:inline"> · {t("growth.drivers")}: {r.drivers} · {t("growth.hosts")}: {r.hosts}{r.invited_by_user && ` · ${t("growth.invited_by_user")}`}</span></>])} /><DataRows title={t("growth.chargers_title")} rows={growth.data.chargersBySource.map(c => [source(c.source), <>{t("growth.listed")}: {c.listed} · {t("growth.approved")}: {c.approved}<span className="hidden lg:inline"> · {t("growth.listed_30d")}: {c.listed_30d} · {t("growth.approved_30d")}: {c.approved_30d}</span></>])} /><DataRows title={t("growth.daily_title")} rows={growth.data.daily.filter(d => d.drivers || d.hosts).map(d => [formatDate(`${d.date}T12:00:00Z`), `${t("growth.drivers")}: ${d.drivers} · ${t("growth.hosts")}: ${d.hosts}`])} /><Button variant="outline" onClick={exportGrowth}>{t("admin_overview.download_csv")}</Button></AccordionContent></AccordionItem></Accordion></>}</section>
    <section className="mt-8"><h2 className="text-base font-semibold">{t("host.dash_payments")}</h2>{payments.isError && <LoadError className="mt-4" error={payments.error} onRetry={() => void payments.refetch()} />}{payments.data?.map(s => <div key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-b border-border py-4"><div className="min-w-0">{s.chargers?.name && <p className="text-sm font-medium">{s.chargers.name}</p>}<p className="text-xs text-muted-foreground">{s.payment_method ? t(`pay_methods.m_${s.payment_method}`, { defaultValue: s.payment_method }) : t("pay_methods.direct")}<span className="hidden lg:inline"> · <bdi>{formatDate(s.created_at)}</bdi></span></p></div><bdi className="text-base font-semibold tabular-nums text-primary">{formatUsd(s.final_cost, s.currency)}</bdi></div>)}</section>
    <Accordion type="single" collapsible className="mt-8"><AccordionItem value="details"><AccordionTrigger className="text-start">{t("admin_space.details")}</AccordionTrigger><AccordionContent>
      {health.isError && <LoadError error={health.error} onRetry={() => void health.refetch()} />}{health.data && <DataRows title={t("admin_health.title")} rows={HEALTH_CHECKS.filter(k => health.data?.counts[k] != null).map(k => [t(`admin_health.${k}`), health.data?.counts[k]])} />}
      {interest.isError && <LoadError error={interest.error} onRetry={() => void interest.refetch()} />}{interest.data && <DataRows title={t("wallet_soon.admin_title")} rows={Object.entries(interest.data.byCountry).map(([code, n]) => [nameOf(code), `${t("wallet_soon.admin_drivers")}: ${n.driver} · ${t("wallet_soon.admin_hosts")}: ${n.host}`])} />}
      {deletion.isError && <LoadError error={deletion.error} onRetry={() => void deletion.refetch()} />}{deletion.data && <DataRows title={t("admin_overview.deletions_title")} rows={deletion.data.byDay.map(d => [formatDate(`${d.date}T12:00:00Z`), d.count])} />}
    </AccordionContent></AccordionItem></Accordion>
  </main>;
}

function Metric({ label, value }: { label: string; value: number | null }) {
  if (value == null) return null;
  return <div className="min-w-0 rounded-lg border border-border bg-card p-3 lg:p-4"><p className="text-2xl font-semibold tabular-nums"><bdi>{value}</bdi></p><p className="mt-1 text-xs text-muted-foreground">{label}</p></div>;
}
function KnownRow({ label, value }: { label: string; value: number | null }) { return value == null ? null : <div className="flex justify-between gap-3 border-b border-border py-3 text-sm"><span>{label}</span><bdi>{value}</bdi></div>; }
function DataRows({ title, rows }: { title: string; rows: [ReactNode, ReactNode][] }) {
  if (!rows.length) return null;
  return <section className="mb-6"><h3 className="text-sm font-semibold">{title}</h3>{rows.map(([label, value], i) => <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-b border-border py-3 text-sm"><span>{label}</span><span className="text-end tabular-nums">{value}</span></div>)}</section>;
}