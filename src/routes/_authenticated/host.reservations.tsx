import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { listHostReservations } from "@/lib/reservations.functions";
import { ReservationCard } from "@/components/HostReservationCard";
import { supabase } from "@/integrations/supabase/client";
import { useNotificationTarget } from "@/hooks/useNotificationTarget";
import { APP_NAME } from "@/lib/brand";
import { DayHeading, groupByDay } from "@/components/HostChargerParts";

export const Route = createFileRoute("/_authenticated/host/reservations")({
  head: () => ({
    meta: [
      { title: `Incoming reservations | ${APP_NAME}` },
      { name: "description", content: "Approve, decline or mark no-shows for the bookings drivers request at your chargers in your country." },
      { property: "og:title", content: `Incoming reservations | ${APP_NAME}` },
      { property: "og:description", content: "Approve, decline or mark no-shows for the bookings drivers request at your chargers in your country." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HostReservations,
});

function HostReservations() {
  const { t } = useTranslation();
  const fn = useServerFn(listHostReservations);
  const { data = [], refetch } = useQuery({
    queryKey: ["host-reservations"],
    queryFn: () => fn(),
    refetchInterval: 10_000,
  });

  useNotificationTarget(data);
  useEffect(() => {
    const ch = supabase
      .channel("host-reservations-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "reservations" }, () => refetch())
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [refetch]);

  return (
    <main className="host-calm mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
      <h1 className="font-display text-2xl font-bold sm:text-3xl">{t("host.reservations_title")}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{t("host.reservations_live")}</p>

      <div className="mt-5 space-y-4">
        {data.length === 0 && (
          <div className="rounded-2xl border border-border bg-card p-8 text-center font-mono text-sm text-muted-foreground">
            {t("host.no_reservations")} <Link to="/host/new" className="underline text-primary">{t("host.add_charger_link")}</Link>
          </div>
        )}
        {groupByDay(data, (r) => r.start_at).map((g) => (
          <section key={g.key} className="space-y-2">
            <DayHeading label={g.label} />
            {g.rows.map((r) => (
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              <div key={r.id} data-notification-id={r.id} className="rounded-lg"><ReservationCard r={r} refetch={refetch} chargerName={(r as any).chargers?.name} /></div>
            ))}
          </section>
        ))}
      </div>
    </main>
  );
}

