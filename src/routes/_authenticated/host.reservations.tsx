import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { listHostReservations } from "@/lib/reservations.functions";
import { ReservationCard } from "@/components/HostReservationCard";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/host/reservations")({
  head: () => ({
    meta: [
      { title: "Incoming reservations | ChargeLink Lebanon" },
      { name: "description", content: "Approve, decline or mark no-shows for the bookings drivers request at your chargers in Lebanon." },
      { property: "og:title", content: "Incoming reservations | ChargeLink Lebanon" },
      { property: "og:description", content: "Approve, decline or mark no-shows for the bookings drivers request at your chargers in Lebanon." },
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
    <main className="mx-auto w-full max-w-4xl px-4 py-6">
      <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight">{t("host.reservations_title")}</h1>
      <p className="mt-1 font-mono text-xs uppercase text-muted-foreground">{t("host.reservations_live")}</p>

      <div className="mt-6 space-y-2">
        {data.length === 0 && (
          <div className="rounded-2xl border border-border bg-card p-8 text-center font-mono text-sm text-muted-foreground">
            {t("host.no_reservations")} <Link to="/host/new" className="underline text-primary">{t("host.add_charger_link")}</Link>
          </div>
        )}
        {data.map((r) => (
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          <ReservationCard key={r.id} r={r} refetch={refetch} chargerName={(r as any).chargers?.name} />
        ))}
      </div>
    </main>
  );
}

