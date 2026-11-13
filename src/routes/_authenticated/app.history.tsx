import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import { Banknote, ChevronRight, Gauge, MapPin, Navigation, QrCode } from "lucide-react";
import { listMySessions } from "@/lib/sessions.functions";
import { listMyReservations } from "@/lib/reservations.functions";
import { reservationStep, sessionStep, splitBookings, type BookingStep } from "@/lib/bookings";
import { Button } from "@/components/ui/button";
import { ListSkeleton } from "@/components/ListSkeleton";
import { LoadError } from "@/components/LoadError";
import { formatUsd } from "@/lib/country";
import { formatDateTime } from "@/lib/format-date";
import { APP_NAME } from "@/lib/brand";

export const Route = createFileRoute("/_authenticated/app/history")({
  head: () => ({
    meta: [
      { title: `Bookings | ${APP_NAME}` },
      { name: "description", content: "Your current booking with its next step, and your past bookings and charging sessions." },
      { property: "og:title", content: `Bookings | ${APP_NAME}` },
      { property: "og:description", content: "Your current booking with its next step, and your past bookings and charging sessions." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BookingsPage,
});

type Reservation = Awaited<ReturnType<typeof listMyReservations>>[number];
type Session = Awaited<ReturnType<typeof listMySessions>>[number];
type ChargerRef = { name?: string; latitude?: number; longitude?: number } | null;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const chargerOf = (row: Reservation | Session) => ((row as any).chargers ?? null) as ChargerRef;

const STEP_ICON = { directions: Navigation, arrived: QrCode, reading: Gauge, pay: Banknote } as const;

function BookingsPage() {
  const { t } = useTranslation();
  const sFn = useServerFn(listMySessions);
  const rFn = useServerFn(listMyReservations);
  const sessions = useQuery({ queryKey: ["my-sessions"], queryFn: () => sFn() });
  const reservations = useQuery({ queryKey: ["my-reservations"], queryFn: () => rFn() });

  const failed = sessions.isError ? sessions : reservations.isError ? reservations : null;
  const loading = sessions.isPending || reservations.isPending;
  const { currentSessions, currentReservations, pastSessions, pastReservations } = splitBookings(reservations.data ?? [], sessions.data ?? []);
  const hasCurrent = currentSessions.length + currentReservations.length > 0;
  const past = [
    ...pastSessions.map((s) => ({ key: `s-${s.id}`, at: s.created_at, node: <PastSession s={s} /> })),
    ...pastReservations.map((r) => ({ key: `r-${r.id}`, at: r.start_at, node: <PastReservation r={r} /> })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6">
      <h1 className="font-display text-2xl font-bold">{t("nav.bookings")}</h1>
      {failed ? (
        <LoadError className="mt-6" error={failed.error} onRetry={() => { void sessions.refetch(); void reservations.refetch(); }} />
      ) : loading ? (
        <div className="mt-6"><ListSkeleton rows={2} /></div>
      ) : (
        <>
          <section className="mt-5 space-y-3">
            {currentSessions.map((s) => <CurrentSession key={s.id} s={s} />)}
            {currentReservations.map((r) => <CurrentReservation key={r.id} r={r} />)}
            {!hasCurrent && (
              <Button asChild className="min-h-12 w-full">
                <Link to="/app"><MapPin className="size-4" />{t("bookings.find_charger")}</Link>
              </Button>
            )}
          </section>
          {past.length > 0 && (
            <section className="mt-8">
              <h2 className="mb-3 text-base font-semibold">{t("bookings.past")}</h2>
              <ul className="space-y-2">{past.map((p) => <li key={p.key}>{p.node}</li>)}</ul>
            </section>
          )}
        </>
      )}
    </main>
  );
}

function CurrentCard({ name, when, status, open, children }: { name?: string; when: string; status: string; open: ReactNode; children: ReactNode }) {
  return (
    <article className="rounded-2xl border border-primary/40 bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="break-words font-display text-lg font-bold">{name}</h2>
          <p className="mt-1 text-sm text-muted-foreground"><bdi>{when}</bdi></p>
        </div>
        <span className="shrink-0 rounded-full bg-primary/15 px-2.5 py-1 text-xs font-semibold text-primary">{status}</span>
      </div>
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] gap-2">{children}{open}</div>
    </article>
  );
}

function StepLabel({ step }: { step: BookingStep }) {
  const { t } = useTranslation();
  const Icon = STEP_ICON[step];
  return <><Icon className="size-4 shrink-0" />{t(`bookings.step_${step}`)}</>;
}

function OpenButton({ children }: { children: ReactNode }) {
  return <Button asChild variant="outline" size="icon" className="size-12 shrink-0">{children}</Button>;
}

function CurrentReservation({ r }: { r: Reservation }) {
  const { t } = useTranslation();
  const charger = chargerOf(r);
  const step = reservationStep(r.status);
  const located = charger?.latitude != null && charger?.longitude != null;
  const details = <Link to="/app/reservations/$id" params={{ id: r.id }} aria-label={t("bookings.details")} title={t("bookings.details")}><ChevronRight className="size-5 rtl:rotate-180" /></Link>;
  return (
    <CurrentCard name={charger?.name} when={formatDateTime(r.start_at)} status={t(`reservation.status_${r.status}`, { defaultValue: r.status })} open={<OpenButton>{details}</OpenButton>}>
      {step === "directions" && located ? (
        <Button asChild className="min-h-12 w-full whitespace-normal">
          <a href={`https://www.google.com/maps/dir/?api=1&destination=${charger.latitude},${charger.longitude}`} target="_blank" rel="noopener noreferrer"><StepLabel step="directions" /></a>
        </Button>
      ) : (
        <Button asChild className="min-h-12 w-full whitespace-normal">
          <Link to="/app/reservations/$id" params={{ id: r.id }}><StepLabel step={step ?? "directions"} /></Link>
        </Button>
      )}
    </CurrentCard>
  );
}

function CurrentSession({ s }: { s: Session }) {
  const { t } = useTranslation();
  const step = sessionStep(s.status) ?? "pay";
  return (
    <CurrentCard name={chargerOf(s)?.name} when={formatDateTime(s.started_at ?? s.created_at)} status={t(`pilot.status_${s.status}`, { defaultValue: s.status })} open={null}>
      <Button asChild className="col-span-2 min-h-12 w-full whitespace-normal">
        {s.status === "active"
          ? <Link to="/app/sessions/$id" params={{ id: s.id }}><StepLabel step={step} /></Link>
          : <Link to="/app/sessions/$id/pay" params={{ id: s.id }}><StepLabel step={step} /></Link>}
      </Button>
    </CurrentCard>
  );
}

const pastRow = "flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3 transition-colors hover:border-primary/50";

function PastSession({ s }: { s: Session }) {
  const { t } = useTranslation();
  const cost = s.final_cost ?? s.total_cost;
  const kwh = s.metered_kwh != null ? Number(s.metered_kwh) : null;
  return (
    <Link to="/app/sessions/$id/pay" params={{ id: s.id }} className={pastRow}>
      <span className="min-w-0">
        <span className="block break-words font-semibold">{chargerOf(s)?.name}</span>
        <span className="block text-sm text-muted-foreground">
          <bdi>{formatDateTime(s.created_at)}</bdi>
          {kwh != null && <span className="hidden lg:inline"> · <bdi dir="ltr">{kwh.toFixed(1)} kWh</bdi></span>}
          <span className="hidden lg:inline"> · {t(`pilot.status_${s.status}`, { defaultValue: s.status })}</span>
        </span>
      </span>
      {cost != null && <bdi dir="ltr" className="shrink-0 font-display text-base font-bold text-primary">{formatUsd(cost, s.currency)}</bdi>}
    </Link>
  );
}

function PastReservation({ r }: { r: Reservation }) {
  const { t } = useTranslation();
  return (
    <Link to="/app/reservations/$id" params={{ id: r.id }} className={pastRow}>
      <span className="min-w-0">
        <span className="block break-words font-semibold">{chargerOf(r)?.name}</span>
        <span className="block text-sm text-muted-foreground"><bdi>{formatDateTime(r.start_at)}</bdi></span>
      </span>
      <span className="shrink-0 text-sm text-muted-foreground">{t(`reservation.status_${r.status}`, { defaultValue: r.status })}</span>
    </Link>
  );
}
