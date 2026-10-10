import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { listMySessions } from "@/lib/sessions.functions";
import { listMyReservations } from "@/lib/reservations.functions";
import { EmptyState } from "@/components/EmptyState";
import { Zap, CalendarClock } from "lucide-react";
import { formatUsd } from "@/lib/country";
import { formatDateTime } from "@/lib/format-date";
import { APP_NAME } from "@/lib/brand";

export const Route = createFileRoute("/_authenticated/app/history")({
  head: () => ({
    meta: [
      { title: `Charging history | ${APP_NAME}` },
      { name: "description", content: "Review your past charging sessions in your country: energy delivered, cost and previous bookings." },
      { property: "og:title", content: `Charging history | ${APP_NAME}` },
      { property: "og:description", content: "Review your past charging sessions in your country: energy delivered, cost and previous bookings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HistoryPage,
});

function HistoryPage() {
  const { t } = useTranslation();
  const sFn = useServerFn(listMySessions);
  const rFn = useServerFn(listMyReservations);
  const { data: sessions = [] } = useQuery({ queryKey: ["my-sessions"], queryFn: () => sFn() });
  const { data: reservations = [] } = useQuery({ queryKey: ["my-reservations"], queryFn: () => rFn() });

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6">
      <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight">{t("history.title")}</h1>

      <section className="mt-6">
        <h2 className="mb-3 font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{t("history.sessions")}</h2>
        {sessions.length === 0 && (
          <EmptyState
            icon={<Zap className="size-5" strokeWidth={2.5} />}
            title={t("empty.no_sessions_title")}
            description={t("empty.no_sessions_desc")}
            actionLabel={t("empty.explore_action")}
            actionTo="/app"
          />
        )}
        <div className="space-y-2">
          {sessions.map((s) => (
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            <div key={s.id} className="flex items-center justify-between rounded-2xl border border-border bg-card p-3">
              <div>
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                <div className="font-display font-extrabold uppercase">{(s as any).chargers?.name}</div>
                <div className="font-mono text-[10px] uppercase text-muted-foreground">
                  {formatDateTime(s.created_at)} · {Number(s.live_kwh ?? 0).toFixed(1)} kWh · {t(`pilot.status_${s.status}`, { defaultValue: s.status })}
                </div>
              </div>
              <div className="font-display text-lg font-extrabold text-primary">
                {formatUsd(s.final_cost ?? s.total_cost ?? 0)}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="mb-3 font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{t("history.reservations")}</h2>
        {reservations.length === 0 && (
          <EmptyState
            icon={<CalendarClock className="size-5" strokeWidth={2.5} />}
            title={t("empty.no_reservations_title")}
            description={t("empty.no_reservations_desc")}
            actionLabel={t("empty.explore_action")}
            actionTo="/app"
          />
        )}
        <div className="space-y-2">
          {reservations.map((r) => (
            <Link
              key={r.id}
              to="/app/reservations/$id"
              params={{ id: r.id }}
              className="flex items-center justify-between rounded-2xl border border-border bg-card p-3 hover:border-primary/50 transition-colors"
            >
              <div>
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                <div className="font-display font-extrabold uppercase">{(r as any).chargers?.name}</div>
                <div className="font-mono text-[10px] uppercase text-muted-foreground">
                  {formatDateTime(r.start_at)} · {t(`reservation.status_${r.status}`, { defaultValue: r.status })}
                </div>
              </div>
              <span className="font-display text-sm font-extrabold text-primary">→</span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
