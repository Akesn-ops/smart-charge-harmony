import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { CalendarDays, ChevronRight, Plus, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getHostChargers, getHostStats } from "@/lib/chargers.functions";
import { listHostReservations } from "@/lib/reservations.functions";
import { ReservationCard } from "@/components/HostReservationCard";
import { HostSessionCard } from "@/components/HostSessionCard";
import { listHostOpenSessions } from "@/lib/sessions.functions";
import { HowItWorks } from "@/components/HowItWorks";
import { COUNTRIES, formatUsd } from "@/lib/country";
import { APP_NAME } from "@/lib/brand";
import { ListSkeleton } from "@/components/ListSkeleton";
import { LoadError } from "@/components/LoadError";
import { SetupChecklist } from "@/components/HostKit";
import { getHostSetup } from "@/lib/host-kit.functions";
import { usePowerStatuses } from "@/hooks/usePowerStatuses";
import { PowerStatusEditor } from "@/components/PowerStatus";

export const Route = createFileRoute("/_authenticated/host/")({
  head: () => ({
    meta: [
      { title: `Host dashboard | ${APP_NAME}` },
      { name: "description", content: "Today's bookings, sessions to settle and this month's earnings, with only what needs your action now." },
      { property: "og:title", content: `Host dashboard | ${APP_NAME}` },
      { property: "og:description", content: "Today's bookings, sessions to settle and this month's earnings at a glance." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HostDashboard,
});

function HostDashboard() {
  const { t, i18n } = useTranslation();
  const listFn = useServerFn(getHostChargers);
  const chargersQuery = useQuery({ queryKey: ["host-chargers"], queryFn: () => listFn() });
  const chargers = chargersQuery.data ?? [];
  const setupFn = useServerFn(getHostSetup);
  const { data: setup = [] } = useQuery({ queryKey: ["host-setup"], queryFn: () => setupFn() });
  const { reports, now } = usePowerStatuses();
  const statsFn = useServerFn(getHostStats);
  const { data: stats } = useQuery({ queryKey: ["host-stats"], queryFn: () => statsFn() });
  const resFn = useServerFn(listHostReservations);
  const bookingsQuery = useQuery({ queryKey: ["host-reservations"], queryFn: () => resFn() });
  const bookings = bookingsQuery.data ?? [];
  const openFn = useServerFn(listHostOpenSessions);
  const openQuery = useQuery({ queryKey: ["host-open-sessions"], queryFn: () => openFn(), refetchInterval: 10_000 });
  const openSessions = openQuery.data ?? [];

  const currentTime = new Date();
  const today = currentTime.toDateString();
  const nextBooking = bookings
    .filter((r) => r.status === "confirmed" && new Date(r.start_at).getTime() > currentTime.getTime())
    .sort((a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime())[0];
  const todayCount = bookings.filter((r) => new Date(r.start_at).toDateString() === today && (r.status === "pending" || r.status === "confirmed")).length;
  const pending = bookings.filter((r) => r.status === "pending");
  const incomplete = chargers.filter((c) => {
    const f = setup.find((x) => x.id === c.id);
    return c.approval_status !== "approved" || !f || f.photos === 0 || !f.accessNote || f.paymentMethods === 0;
  });
  const approved = chargers.filter((c) => c.approval_status === "approved");
  const loading = bookingsQuery.isPending || openQuery.isPending || chargersQuery.isPending;
  const nothing = !loading && pending.length === 0 && openSessions.length === 0 && incomplete.length === 0;

  return (
    <main className="host-calm mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-6">
      <h1 className="font-display text-2xl font-bold sm:text-3xl">{t("nav.today")}</h1>

      <dl className="mt-4 grid grid-cols-3 gap-2">
        <Summary label={t("host_flow.today_bookings")} value={bookingsQuery.isSuccess ? String(todayCount) : "—"} to="/host/reservations" />
        <Summary label={t("host_flow.to_settle")} value={openQuery.isSuccess ? String(openSessions.length) : "—"} highlight={openSessions.length > 0} />
        <Summary label={t("host_flow.this_month")} value={stats?.revenue != null ? formatUsd(stats.revenue) : "—"} to="/host/earnings" />
      </dl>

      {chargersQuery.isSuccess && chargers.length === 0 && <div className="mt-6 space-y-4">
        <HowItWorks role="host" />
        <Button asChild className="min-h-12 w-full"><Link to="/host/new"><Plus className="size-4" />{t("host.add_charger")}</Link></Button>
      </div>}

      <section className="mt-7" aria-labelledby="needs-action">
        <h2 id="needs-action" className="font-display text-lg font-semibold">{t("host_flow.needs_action")}</h2>
        {loading && <div className="mt-3"><ListSkeleton rows={2} /></div>}
        {bookingsQuery.isError && <div className="mt-3"><LoadError error={bookingsQuery.error} onRetry={() => void bookingsQuery.refetch()} /></div>}
        {openQuery.isError && <div className="mt-3"><LoadError error={openQuery.error} onRetry={() => void openQuery.refetch()} /></div>}
        {nothing && <div className="mt-3">
          <p className="flex items-center gap-2 rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground"><CheckCircle2 className="size-5 shrink-0 text-success" />{t("host_flow.all_clear")}</p>
          {nextBooking && <Link to="/host/reservations" className="mt-2 flex min-h-14 items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 text-sm hover:bg-muted">
            <span className="min-w-0">
              <time dateTime={nextBooking.start_at} className="block font-medium">{new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium", timeStyle: "short" }).format(new Date(nextBooking.start_at))}</time>
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(nextBooking as any).chargers?.name && <span className="block break-words text-muted-foreground">{(nextBooking as any).chargers.name}</span>}
            </span>
            <ChevronRight className="size-5 shrink-0 text-muted-foreground rtl:-scale-x-100" aria-hidden />
          </Link>}
        </div>}

        {pending.length > 0 && <div className="mt-4">
          <h3 className="text-sm font-semibold text-muted-foreground">{t("host_flow.bookings_to_confirm")} · {pending.length}</h3>
          <div className="mt-2 space-y-2">
            {pending.slice(0, 5).map((r) => (
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              <ReservationCard key={r.id} r={r} refetch={() => void bookingsQuery.refetch()} chargerName={(r as any).chargers?.name} />
            ))}
          </div>
        </div>}

        {openSessions.length > 0 && <div className="mt-5">
          <h3 className="text-sm font-semibold text-muted-foreground">{t("pilot.host_sessions")} · {openSessions.length}</h3>
          <details className="mt-1 text-sm text-muted-foreground"><summary className="min-h-11 cursor-pointer py-3">{t("admin_space.help")}</summary><p>{t("pilot.host_sessions_help")}</p></details>
          <div className="mt-2 space-y-2">
            {openSessions.map((x) => (
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              <HostSessionCard key={x.id} s={x as any} refetch={() => void openQuery.refetch()} />
            ))}
          </div>
        </div>}

      {approved.length > 0 && <section className="mt-7" aria-labelledby="power-now">
        <h2 id="power-now" className="font-display text-lg font-semibold">{t("power.today_title")}</h2>
        <div className="mt-3 space-y-2">
          {approved.map((c) => (
            <div key={c.id} className="rounded-lg border border-border bg-card p-4">
              <p className="mb-2 break-words text-sm font-semibold">{c.name}</p>
              <PowerStatusEditor chargerId={c.id} timeZone={COUNTRIES[c.country]?.timeZone} bare />
            </div>
          ))}
        </div>
      </section>}

        {incomplete.length > 0 && <div className="mt-5">
          <h3 className="text-sm font-semibold text-muted-foreground">{t("host_flow.finish_setup")}</h3>
          <div className="mt-2 space-y-2">
            {incomplete.map((c) => (
              <div key={c.id} className="rounded-lg border border-border bg-card p-4">
                <Link to="/host/chargers/$id" params={{ id: c.id }} className="flex min-h-11 items-center justify-between gap-3 font-semibold">
                  <span className="min-w-0 break-words">{c.name}</span>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground rtl:-scale-x-100" aria-hidden />
                </Link>
                <SetupChecklist chargerId={c.id} approvalStatus={c.approval_status} facts={setup.find((f) => f.id === c.id)} power={reports.get(c.id)} timeZone={COUNTRIES[c.country]?.timeZone} now={now} hideWhenComplete />
              </div>
            ))}
          </div>
        </div>}
      </section>



      <nav aria-label={t("host_flow.all_bookings")} className="mt-8 rounded-lg border border-border bg-card">
        <MoreLink to="/host/reservations" icon={<CalendarDays className="size-5" />} label={t("host_flow.all_bookings")} />
      </nav>
    </main>
  );
}

function Summary({ label, value, to, highlight }: { label: string; value: string; to?: "/host/reservations" | "/host/earnings"; highlight?: boolean }) {
  if (value === "—") return null;
  const body = <>
    <dt className="text-xs leading-snug text-muted-foreground">{label}</dt>
    <dd className="mt-1 break-words font-display text-xl font-bold" dir="ltr">{value}</dd>
  </>;
  const cls = `block min-h-20 min-w-0 rounded-lg border p-3 ${highlight ? "border-primary/60 bg-primary/10" : "border-border bg-card"}`;
  return to ? <Link to={to} className={`${cls} hover:bg-muted`}>{body}</Link> : <div className={cls}>{body}</div>;
}

function MoreLink({ to, icon, label }: { to: "/host/chargers" | "/host/reservations" | "/host/earnings" | "/host/new"; icon: React.ReactNode; label: string }) {
  return (
    <Link to={to} className="flex min-h-14 items-center gap-3 px-4 text-base font-medium hover:bg-muted">
      <span className="text-muted-foreground">{icon}</span>
      <span className="min-w-0 flex-1">{label}</span>
      <ChevronRight className="size-5 text-muted-foreground rtl:-scale-x-100" aria-hidden />
    </Link>
  );
}
