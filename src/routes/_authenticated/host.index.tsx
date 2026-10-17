import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { Plus, TrendingUp, Zap, Star, QrCode, Printer, Pencil, Clock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getHostChargers, toggleChargerAvailability, getHostStats, getHostMoney } from "@/lib/chargers.functions";
import { listHostReservations } from "@/lib/reservations.functions";
import { ReservationCard } from "@/components/HostReservationCard";
import { HostSessionCard } from "@/components/HostSessionCard";
import { VerifiedBadge } from "@/components/Support";
import { listHostOpenSessions } from "@/lib/sessions.functions";
import { PaymentMethodsEditor } from "@/components/PaymentMethods";
import { PowerStatusEditor } from "@/components/PowerStatus";
import { HowItWorks } from "@/components/HowItWorks";
import type { Database } from "@/integrations/supabase/types";
import { COUNTRIES, formatLbp, formatUsd, settingsFor } from "@/lib/country";
import { formatDateTime } from "@/lib/format-date";
import { APP_NAME } from "@/lib/brand";
import { friendlyError } from "@/lib/errors";
import { ListSkeleton } from "@/components/ListSkeleton";
import { LoadError } from "@/components/LoadError";
import { useMyReferralCode } from "@/components/ShareLink";
import { SetupChecklist, ShareChargerCard, type HostSetupFacts } from "@/components/HostKit";
import { getHostSetup } from "@/lib/host-kit.functions";
import { usePowerStatuses } from "@/hooks/usePowerStatuses";
import type { PowerReport } from "@/lib/power-status";

type Charger = Omit<Database["public"]["Tables"]["chargers"]["Row"], "qr_code" | "reviewed_at" | "reviewed_by" | "is_demo" | "needs_rereview_at">;

export const Route = createFileRoute("/_authenticated/host/")({
  head: () => ({
    meta: [
      { title: `Host dashboard | ${APP_NAME}` },
      { name: "description", content: "Manage your chargers, availability, monthly earnings and ratings in your country from one dashboard." },
      { property: "og:title", content: `Host dashboard | ${APP_NAME}` },
      { property: "og:description", content: "Manage your chargers, availability, monthly earnings and ratings in your country from one dashboard." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HostDashboard,
});

function HostDashboard() {
  const { t } = useTranslation();
  const listFn = useServerFn(getHostChargers);
  const chargersQuery = useQuery({
    queryKey: ["host-chargers"],
    queryFn: () => listFn(),
  });
  const { data: chargers = [], refetch } = chargersQuery;
  const { data: shareCode } = useMyReferralCode();
  const setupFn = useServerFn(getHostSetup);
  const { data: setup = [] } = useQuery({ queryKey: ["host-setup"], queryFn: () => setupFn() });
  const setupBy = new Map(setup.map((f) => [f.id, f]));
  const { reports: powerReports, now } = usePowerStatuses();

  const toggleFn = useServerFn(toggleChargerAvailability);
  const toggle = useMutation({
    mutationFn: ({ id, is_available }: { id: string; is_available: boolean }) => toggleFn({ data: { id, is_available } }),
    onSuccess: (_, vars) => {
      toast.success(vars.is_available ? t("host.charger_enabled") : t("host.charger_disabled"));
      void refetch();
    },
    onError: (err) => toast.error(friendlyError(err, t)),
  });

  const statsFn = useServerFn(getHostStats);
  const { data: stats } = useQuery({ queryKey: ["host-stats"], queryFn: () => statsFn() });
  const noData = t("host.no_data_yet");

  const resFn = useServerFn(listHostReservations);
  const bookingsQuery = useQuery({ queryKey: ["host-reservations"], queryFn: () => resFn() });
  const { data: bookings = [], refetch: refetchBookings } = bookingsQuery;
  const openFn = useServerFn(listHostOpenSessions);
  const openQuery = useQuery({ queryKey: ["host-open-sessions"], queryFn: () => openFn(), refetchInterval: 10_000 });
  const { data: openSessions = [], refetch: refetchOpen } = openQuery;
  const moneyFn = useServerFn(getHostMoney);
  const { data: money } = useQuery({ queryKey: ["host-money"], queryFn: () => moneyFn() });

  return (
    <main className="host-dashboard mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-7 grid gap-4 sm:flex sm:items-end sm:justify-between">
        <div>
          <span className="inline-block rounded-full bg-secondary px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-primary">
            {t("host.badge")}
          </span>
          <h1 className="mt-3 font-display text-3xl font-bold leading-tight sm:text-4xl">{t("host.dashboard_title")}</h1>
        </div>
        <Button asChild className="w-full sm:w-auto"><Link to="/host/new"><Plus className="size-4" />{t("host.add_charger")}</Link></Button>
      </div>

      <div className="mb-6">
        <HowItWorks role="host" />
      </div>



      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi icon={<TrendingUp className="size-5" strokeWidth={2.5} />} label={t("host.revenue_month")} value={stats?.revenue != null ? formatUsd(stats.revenue) : "—"} hint={stats && stats.revenue == null ? noData : undefined} highlight />
        <Kpi icon={<Zap className="size-5" strokeWidth={2.5} />} label={t("host.sessions_month")} value={stats?.sessions != null ? String(stats.sessions) : "—"} hint={stats && stats.sessions == null ? noData : undefined} />
        <Kpi icon={<Star className="size-5" strokeWidth={2.5} />} label={t("host.avg_rating")} value={stats?.avgRating != null ? `★ ${stats.avgRating.toFixed(1)}` : "—"} hint={stats && stats.avgRating == null ? noData : undefined} />
        <Kpi icon={<TrendingUp className="size-5" strokeWidth={2.5} />} label={t("host.occupancy")} value={stats?.occupancy != null ? `${stats.occupancy.toFixed(0)}%` : "—"} hint={stats && stats.occupancy == null ? noData : undefined} />
      </div>



      <div id="host-chargers" className="mt-8 scroll-mt-20">
        <h2 className="mb-4 font-display text-xl font-extrabold uppercase">{t("host.my_chargers")}</h2>
        {chargersQuery.isPending ? (
          <ListSkeleton rows={2} />
        ) : chargersQuery.isError ? (
          <LoadError error={chargersQuery.error} onRetry={() => void refetch()} />
        ) : chargers.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card p-8 text-center">
            <p className="font-mono text-sm text-muted-foreground">{t("host.no_chargers")}</p>
            <Link to="/host/new" className="mt-4 inline-flex rounded-2xl bg-primary px-4 py-2 font-display font-extrabold uppercase text-primary-foreground hover:bg-primary/90 transition-colors">
              {t("host.add_charger")}
            </Link>
          </div>
        ) : (
          <div className="grid items-start gap-6 md:grid-cols-2">
            {chargers.map((c) => (
              <ChargerCard key={c.id} charger={c} shareCode={shareCode} setup={setupBy.get(c.id)} power={powerReports.get(c.id)} now={now} onToggle={() => toggle.mutate({ id: c.id, is_available: !c.is_available })} isPending={toggle.isPending} />
            ))}
          </div>
        )}
      </div>
      <section className="mt-10">
        <h2 className="font-display text-2xl font-extrabold uppercase">{t("pilot.host_sessions")}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{t("pilot.host_sessions_help")}</p>
        <div className="mt-4 space-y-2">
          {openQuery.isPending && <ListSkeleton rows={1} />}
          {openQuery.isError && <LoadError error={openQuery.error} onRetry={() => void refetchOpen()} />}
          {openQuery.isSuccess && openSessions.length === 0 && <EmptyBox text={t("pilot.no_open_sessions")} />}
          {openSessions.map((x) => (
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            <HostSessionCard key={x.id} s={x as any} refetch={() => void refetchOpen()} />
          ))}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="font-display text-2xl font-extrabold uppercase">{t("host.dash_bookings")}</h2>
        <div className="mt-4 space-y-2">
          {bookingsQuery.isPending && <ListSkeleton rows={2} />}
          {bookingsQuery.isError && <LoadError error={bookingsQuery.error} onRetry={() => void refetchBookings()} />}
          {bookingsQuery.isSuccess && bookings.length === 0 && <EmptyBox text={t("host.no_reservations")} />}
          {bookings.slice(0, 20).map((r) => (
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            <ReservationCard key={r.id} r={r} refetch={() => void refetchBookings()} chargerName={(r as any).chargers?.name} />
          ))}
        </div>
        {bookings.length > 20 && (
          <Link to="/host/reservations" className="mt-3 inline-block font-mono text-xs font-bold uppercase text-primary">{t("host.dash_see_all")} <span aria-hidden className="inline-block rtl:-scale-x-100">→</span></Link>
        )}
      </section>

      <section className="mt-10 grid gap-6 lg:grid-cols-2">
        <MoneyList
          title={t("host.dash_payments")}
          empty={t("host.dash_no_payments")}
          rows={(money?.payments ?? []).map((p) => ({ id: p.id, amount: p.amount, date: p.created_at, label: `${p.charger} · ${p.payment_method ? t(`pay_methods.m_${p.payment_method}`, { defaultValue: p.payment_method }) : t("pay_methods.direct")}`, tag: t(`host.pay_status_${p.status}`) }))}
        />
        <MoneyList
          title={t("host.received_direct")}
          note={t("host.received_direct_note")}
          empty={t("host.dash_no_payouts")}
          rows={(money?.payouts ?? []).filter((p) => p.offline).map((p) => ({ id: p.id, amount: p.amount, date: p.created_at, label: t("host.dash_payout_label", { fee: Math.round(settingsFor(chargers[0]?.country).platformFeeRate * 10000) / 100 }) }))}
        />
        {(money?.payouts ?? []).some((p) => !p.offline) && (
          <MoneyList
            title={t("host.dash_payouts")}
            empty={t("host.dash_no_payouts")}
            rows={(money?.payouts ?? []).filter((p) => !p.offline).map((p) => ({ id: p.id, amount: p.amount, date: p.created_at, label: t("host.wallet_payout") }))}
          />
        )}
      </section>
    </main>
  );
}

function ChargerCard({ charger: c, shareCode, setup, power, now, onToggle, isPending }: { charger: Charger; shareCode?: string; setup?: HostSetupFacts; power?: PowerReport; now: number; onToggle: () => void; isPending: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="host-charger min-w-0 overflow-hidden rounded-lg border border-border bg-card p-4 sm:p-5">
      {c.photo_url && <img src={c.photo_url} alt={c.name} loading="lazy" decoding="async" width={640} height={256} className="mb-4 aspect-[16/9] w-full rounded-lg object-cover" />}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <div className="font-display text-xl font-bold leading-snug">{c.name}</div>
          <div className="text-xs leading-relaxed text-muted-foreground">{c.city}, {c.country}</div>
          <div className="mt-1">
            {c.approval_status === "approved" ? (
              <VerifiedBadge status={c.approval_status} />
            ) : (
              <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${c.approval_status === "rejected" ? "bg-destructive/15 text-destructive" : "bg-warning/15 text-warning"}`}>
                {t(`verify.status_${c.approval_status}`)}
              </span>
            )}
          </div>
          {c.approval_status === "rejected" && c.rejection_reason && (
            <p className="mt-2 break-words rounded-lg border border-destructive/40 bg-destructive/10 p-2 text-xs font-semibold text-destructive">{t("verify.reason")}: {c.rejection_reason}</p>
          )}
        </div>
        <Button variant="outline" size="sm" onClick={onToggle} disabled={isPending} aria-pressed={c.is_available}
          className={`shrink-0 ${c.is_available ? "border-success/50 bg-success/15 text-success" : "border-border bg-muted text-muted-foreground"}`}>

          {c.is_available ? t("host.on") : t("host.off")}
        </Button>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm font-medium">
        <span className="rounded-md bg-secondary px-2.5 py-2"><bdi dir="ltr">{c.power_kw}kW</bdi></span>
        <span className="rounded-md bg-secondary px-2.5 py-2 text-primary"><bdi dir="ltr">{formatUsd(c.price_per_kwh)}/kWh</bdi></span>
        <span className="rounded-md bg-secondary px-2.5 py-2"><bdi dir="ltr">{c.connector.toUpperCase()}</bdi></span>
      </div>
      <SetupChecklist chargerId={c.id} approvalStatus={c.approval_status} facts={setup} power={power} timeZone={COUNTRIES[c.country]?.timeZone} now={now} />
      <div id={`power-${c.id}`} className="scroll-mt-24">
        <PowerStatusEditor chargerId={c.id} timeZone={COUNTRIES[c.country]?.timeZone} />
      </div>
      <div id={`payments-${c.id}`} className="scroll-mt-24">
        <PaymentMethodsEditor chargerId={c.id} />
      </div>
      {c.approval_status === "approved" && shareCode && <ShareChargerCard chargerId={c.id} name={c.name} shareCode={shareCode} />}
      <div className="host-charger-actions mt-5 grid grid-cols-2 gap-2 border-t border-border pt-5">
        {c.approval_status === "rejected" && (
          <Button asChild variant="destructive" className="col-span-2"><Link to="/host/chargers/$id/edit" params={{ id: c.id }}><Pencil className="size-4" />{t("verify.fix_resubmit")}</Link></Button>
        )}
        <Button asChild variant={c.approval_status === "rejected" ? "outline" : "default"} className="col-span-2"><Link to="/host/chargers/$id/edit" params={{ id: c.id }}><Pencil className="size-4" />{t("host.form.edit_location")}</Link></Button>
        <Button asChild variant="outline"><Link to="/host/chargers/$id/edit" params={{ id: c.id }} hash="hours-title"><Clock className="size-4" />{t("hours.title")}</Link></Button>
        <Button asChild variant="outline"><Link to="/host/chargers/$id/qr" params={{ id: c.id }}><QrCode className="size-4" />{t("host.view_qr")}</Link></Button>
        <Button asChild variant="ghost" className="col-span-2"><Link to="/host/chargers/$id/sticker" params={{ id: c.id }}><Printer className="size-4" />{t("host_kit.print_sticker")}</Link></Button>
      </div>
    </div>
  );
}

function Kpi({ icon, label, value, hint, highlight }: { icon: React.ReactNode; label: string; value: string; hint?: string; highlight?: boolean }) {
  return (
    <div className={`min-w-0 rounded-lg border p-3 sm:p-4 ${highlight ? "border-primary/50 bg-primary text-primary-foreground" : "border-border bg-card"}`}>
      <div className="grid gap-2">
        <span className={`grid size-8 place-items-center rounded-lg border ${highlight ? "border-primary-foreground/30 bg-primary-foreground/10 text-primary-foreground" : "border-border bg-background text-foreground"}`}>{icon}</span>
        <span className={`text-xs leading-relaxed ${highlight ? "text-primary-foreground/70" : "text-muted-foreground"}`}>{label}</span>
      </div>
      <div className="mt-3 break-words font-display text-2xl font-bold">{value}</div>
      {hint && <div className={`mt-1 font-mono text-[10px] ${highlight ? "text-primary-foreground/70" : "text-muted-foreground"}`}>{hint}</div>}
    </div>
  );
}

function EmptyBox({ text }: { text: string }) {
  return <div className="rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">{text}</div>;
}

function MoneyList({ title, empty, rows, note }: { title: string; empty: string; note?: string; rows: { id: string; amount: number; date: string; label: string; tag?: string }[] }) {
  const total = rows.reduce((s, r) => s + r.amount, 0);
  return (
    <div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <h2 className="min-w-0 font-display text-xl font-bold leading-snug">{title}</h2>
        {rows.length > 0 && <span className="font-display font-extrabold text-primary" dir="ltr">{formatUsd(total)}</span>}
      </div>
      {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
      <div className="mt-4 space-y-2">
        {rows.length === 0 && <EmptyBox text={empty} />}
        {rows.map((r) => (
          <div key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 rounded-lg border border-border bg-card p-4">
            <div className="min-w-0">
              <div className="break-words text-sm font-semibold leading-relaxed">{r.label}</div>
              <div className="font-mono text-[10px] text-muted-foreground" dir="ltr">{formatDateTime(r.date)}</div>
            </div>
            <div className="text-end">
              <div className="font-display text-lg font-bold" dir="ltr">{formatUsd(r.amount)}</div>
              <div className="text-[10px] text-muted-foreground" dir="ltr">{formatLbp(r.amount)}</div>
              {r.tag && <div className="mt-0.5 font-mono text-[9px] uppercase text-muted-foreground">{r.tag}</div>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
