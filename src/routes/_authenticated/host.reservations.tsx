import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { format } from "date-fns";
import { Check, X, UserX } from "lucide-react";
import { listHostReservations, confirmReservation, rejectReservation, markNoShow } from "@/lib/reservations.functions";
import { supabase } from "@/integrations/supabase/client";
import { formatUsd } from "@/lib/country";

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

function ReservationCard({
  r,
  refetch,
  chargerName,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  r: any;
  refetch: () => void;
  chargerName?: string;
}) {
  const { t } = useTranslation();
  const confirmFn = useServerFn(confirmReservation);
  const rejectFn = useServerFn(rejectReservation);
  const noShowFn = useServerFn(markNoShow);

  const confirm = useMutation({ mutationFn: () => confirmFn({ data: { id: r.id } }), onSuccess: () => refetch() });
  const reject = useMutation({ mutationFn: () => rejectFn({ data: { id: r.id } }), onSuccess: () => refetch() });
  const noShow = useMutation({ mutationFn: () => noShowFn({ data: { id: r.id } }), onSuccess: () => refetch() });

  const statusI18n = t(`reservation.status_${r.status}`) ?? r.status;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card p-3">
      <div>
        <div className="font-display font-extrabold uppercase">{chargerName ?? t("host.charger")}</div>
        <div className="font-mono text-[10px] uppercase text-muted-foreground">
          Driver #{r.driver_id.slice(0, 8)} · {format(new Date(r.start_at), "PPp")}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-display font-extrabold text-primary">{formatUsd(r.estimated_cost)}</span>
        <span className="rounded-lg border border-border px-3 py-1 font-mono text-[10px] font-bold uppercase">{statusI18n}</span>
        {r.status === "pending" && (
          <>
            <button
              onClick={() => confirm.mutate()}
              disabled={confirm.isPending}
              className="inline-flex items-center gap-1 rounded-xl bg-success px-3 py-1.5 font-mono text-[10px] font-bold uppercase text-primary-foreground disabled:opacity-50"
            >
              <Check className="size-3" strokeWidth={3} /> {t("host.confirm")}
            </button>
            <button
              onClick={() => reject.mutate()}
              disabled={reject.isPending}
              className="inline-flex items-center gap-1 rounded-xl bg-destructive px-3 py-1.5 font-mono text-[10px] font-bold uppercase text-destructive-foreground disabled:opacity-50"
            >
              <X className="size-3" strokeWidth={3} /> {t("host.reject")}
            </button>
          </>
        )}
        {r.status === "confirmed" && (
          <>
            <button
              onClick={() => reject.mutate()}
              disabled={reject.isPending}
              className="inline-flex items-center gap-1 rounded-xl border border-border bg-background px-3 py-1.5 font-mono text-[10px] font-bold uppercase hover:bg-destructive hover:text-destructive-foreground transition-colors"
            >
              <X className="size-3" strokeWidth={3} /> {t("host.cancel")}
            </button>
            <button
              onClick={() => noShow.mutate()}
              disabled={noShow.isPending}
              className="inline-flex items-center gap-1 rounded-xl border border-border bg-background px-3 py-1.5 font-mono text-[10px] font-bold uppercase hover:bg-warning hover:text-warning-foreground transition-colors"
            >
              <UserX className="size-3" strokeWidth={3} /> {t("host.no_show")}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
