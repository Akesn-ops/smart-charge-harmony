import { createFileRoute } from "@tanstack/react-router";
import { MercadoPagoConnect } from "@/components/MercadoPagoConnect";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { listHostEarnings, getWallet } from "@/lib/sessions.functions";
import { TrendingUp } from "lucide-react";
import { formatUsd } from "@/lib/country";
import { useCountry } from "@/components/CountryProvider";
import { formatDateTime } from "@/lib/format-date";
import { APP_NAME } from "@/lib/brand";
import { WalletComingSoon } from "@/components/WalletComingSoon";
import { DayHeading, groupByDay } from "@/components/HostChargerParts";
import { getHostMoney, getHostStats } from "@/lib/chargers.functions";
import { formatLbp } from "@/lib/country";

export const Route = createFileRoute("/_authenticated/host/earnings")({
  head: () => ({
    meta: [
      { title: `Host earnings | ${APP_NAME}` },
      { name: "description", content: "Track your earnings in USD per charger, paid sessions and month-by-month performance." },
      { property: "og:title", content: `Host earnings | ${APP_NAME}` },
      { property: "og:description", content: "Track your earnings in USD per charger, paid sessions and month-by-month performance." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HostEarnings,
});

function HostEarnings() {
  const { settings } = useCountry();
  const { t } = useTranslation();
  const eFn = useServerFn(listHostEarnings);
  const wFn = useServerFn(getWallet);
  const { data: earnings = [] } = useQuery({ queryKey: ["host-earnings"], queryFn: () => eFn() });
  const walletOn = settings?.walletEnabled === true;
  const { data: wallet } = useQuery({ queryKey: ["wallet-me"], queryFn: () => wFn(), enabled: walletOn });

  // Offline payouts are recorded for the books; the host was paid directly, so the wallet balance does not hold them.
  const isOffline = (e: { payment_method: string | null }) => e.payment_method !== "wallet";
  const direct = earnings.filter(isOffline);
  const directTotal = direct.reduce((s, e) => s + Number(e.amount), 0);
  const moneyFn = useServerFn(getHostMoney);
  const { data: money } = useQuery({ queryKey: ["host-money"], queryFn: () => moneyFn() });
  const statsFn = useServerFn(getHostStats);
  const { data: stats } = useQuery({ queryKey: ["host-stats"], queryFn: () => statsFn() });
  const walletTotal = earnings.filter((e) => !isOffline(e)).reduce((s, e) => s + Number(e.amount), 0);

  const currentTime = new Date();
  const weekStart = new Date(currentTime.getFullYear(), currentTime.getMonth(), currentTime.getDate());
  weekStart.setDate(weekStart.getDate() - (weekStart.getDay() + 6) % 7);
  const monthStart = new Date(currentTime.getFullYear(), currentTime.getMonth(), 1);
  const paidTotalSince = (start: Date) => earnings.reduce((total, e) => {
    const paidAt = new Date(e.created_at).getTime();
    return paidAt >= start.getTime() && paidAt <= currentTime.getTime() ? total + Number(e.amount) : total;
  }, 0);

  return (
    <main className="host-calm mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
      <h1 className="font-display text-2xl font-bold sm:text-3xl">{t("host.earnings_title")}</h1>

      <dl className="mt-4 grid grid-cols-2 gap-3">
        <Stat label={t("host_flow.this_week")} value={formatUsd(paidTotalSince(weekStart))} />
        <Stat label={t("host_flow.this_month")} value={formatUsd(paidTotalSince(monthStart))} />
      </dl>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {walletOn && (
        <div className="rounded-2xl border border-primary/50 bg-primary p-5">
          <div className="font-sans text-sm font-medium normal-case text-primary-foreground/70">{t("host.wallet_balance")}</div>
          <div className="mt-2 font-display text-3xl font-extrabold text-primary-foreground">
            {formatUsd(wallet?.balance ?? 0)}
          </div>
          <div className="mt-1 text-[11px] text-primary-foreground/80">{t("host.wallet_not_holding")}</div>
          {walletTotal > 0 && <div className="mt-1 font-sans text-sm normal-case text-primary-foreground/70">{t("host.wallet_payouts_total")}: {formatUsd(walletTotal)}</div>}
        </div>
        )}
        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="inline-flex items-center gap-1 font-sans text-sm font-medium normal-case text-muted-foreground">
            <TrendingUp className="size-3" /> {t("host.received_direct")}
          </div>
          <div className="mt-2 font-display text-3xl font-extrabold">{formatUsd(directTotal)}</div>
          <div className="mt-1 font-sans text-sm normal-case text-muted-foreground">{t("host.sessions_count", { count: direct.length })}</div>
          <div className="mt-1 text-[11px] text-muted-foreground">{t("host.received_direct_note")}</div>
        </div>
      </div>

      {!walletOn && <WalletComingSoon role="host" />}

      <MercadoPagoConnect />

      {stats && <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
        <Stat label={t("host.sessions_month")} value={stats.sessions != null ? String(stats.sessions) : "—"} />
        <Stat label={t("host.avg_rating")} value={stats.avgRating != null ? `★ ${stats.avgRating.toFixed(1)}` : "—"} />
        <Stat label={t("host.occupancy")} value={stats.occupancy != null ? `${stats.occupancy.toFixed(0)}%` : "—"} />
      </dl>}

      <div className="mt-6 space-y-4">
        {earnings.length === 0 && (
          <p className="rounded-lg border border-border bg-card p-6 text-center text-sm text-muted-foreground">{t("host.no_payouts")}</p>
        )}
        {groupByDay(earnings, (e) => e.created_at).map((g) => (
          <section key={g.key} className="space-y-2">
            <DayHeading label={g.label} />
            {g.rows.map((e) => (
              <div key={e.id} className="grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-border bg-card p-3">
                <div className="min-w-0">
                  <div className="break-words text-sm font-medium">{e.description}</div>
                  <div className="text-sm text-muted-foreground">{e.payment_method ? t(`pay_methods.m_${e.payment_method}`, { defaultValue: e.payment_method }) : t("pay_methods.direct")} · <bdi dir="ltr">{formatDateTime(e.created_at)}</bdi></div>
                </div>
                <div className="font-display text-lg font-bold text-success" dir="ltr">+{formatUsd(e.amount)}</div>
              </div>
            ))}
          </section>
        ))}
      </div>

      {(money?.payments ?? []).length > 0 && <details className="group mt-8 rounded-lg border border-border bg-card">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 font-semibold [&::-webkit-details-marker]:hidden">
          <span>{t("host.dash_payments")}</span><span aria-hidden className="text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none">⌄</span>
        </summary>
        <div className="space-y-2 px-3 pb-3">
          {money?.payments.map((p) => (
            <div key={p.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 rounded-md bg-muted p-3">
              <div className="min-w-0">
                <div className="break-words text-sm font-medium">{p.charger} · {p.payment_method ? t(`pay_methods.m_${p.payment_method}`, { defaultValue: p.payment_method }) : t("pay_methods.direct")}</div>
                <div className="text-xs text-muted-foreground"><bdi dir="ltr">{formatDateTime(p.created_at)}</bdi> · {t(`host.pay_status_${p.status}`)}</div>
              </div>
              <div className="text-end" dir="ltr"><div className="font-semibold">{formatUsd(p.amount)}</div><div className="text-xs text-muted-foreground">{formatLbp(p.amount)}</div></div>
            </div>
          ))}
        </div>
      </details>}
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0 rounded-lg border border-border bg-card p-3"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 font-display text-lg font-bold" dir="ltr">{value}</dd></div>;
}
