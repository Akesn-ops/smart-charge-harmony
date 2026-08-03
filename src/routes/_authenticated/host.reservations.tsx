import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { listHostReservations } from "@/lib/reservations.functions";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/host/reservations")({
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
          <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card p-3">
            <div>
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              <div className="font-display font-extrabold uppercase">{(r as any).chargers?.name}</div>
              <div className="font-mono text-[10px] uppercase text-muted-foreground">
                Driver #{r.driver_id.slice(0, 8)} · {new Date(r.start_at).toLocaleString()}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-display font-extrabold text-primary">{Number(r.estimated_cost).toLocaleString()} CLP</span>
              <span className="rounded-lg border border-border px-3 py-1 font-mono text-[10px] font-bold uppercase">
                {r.status}
              </span>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
