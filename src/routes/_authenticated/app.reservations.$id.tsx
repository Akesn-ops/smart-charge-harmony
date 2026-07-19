import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Navigation, QrCode as QrIcon, X } from "lucide-react";
import { getReservation, cancelReservation, checkInWithQr } from "@/lib/reservations.functions";

export const Route = createFileRoute("/_authenticated/app/reservations/$id")({
  component: ReservationView,
});

function ReservationView() {
  const { t } = useTranslation();
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const getFn = useServerFn(getReservation);
  const { data: r, isLoading, refetch } = useQuery({
    queryKey: ["reservation", id],
    queryFn: () => getFn({ data: { id } }),
  });

  const cancelFn = useServerFn(cancelReservation);
  const cancel = useMutation({
    mutationFn: () => cancelFn({ data: { id } }),
    onSuccess: () => refetch(),
  });

  const checkFn = useServerFn(checkInWithQr);
  const check = useMutation({
    mutationFn: () => checkFn({ data: { reservation_id: id, charger_qr: code } }),
    onSuccess: (res) => navigate({ to: "/app/sessions/$id", params: { id: res.session_id } }),
  });

  if (isLoading || !r) return <div className="p-10 text-center font-mono text-xs">{t("common.loading")}</div>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const charger = (r as any).chargers as {
    name: string; address: string; latitude: number; longitude: number;
  };
  const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${charger.latitude},${charger.longitude}`;

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6">
      <Link to="/app" className="mb-4 inline-block font-mono text-[10px] font-bold uppercase text-muted-foreground">{t("reservation.back_to_map")}</Link>
      <div className="brut rounded-2xl bg-card p-6">
        <div className="flex items-center justify-between">
          <span className={`rounded-xl border-2 border-ink px-2 py-1 font-mono text-[10px] font-bold uppercase ${statusColor(r.status)}`}>
            {r.status}
          </span>
          <span className="font-mono text-[10px] uppercase text-muted-foreground">{t("reservation.id_short", { id: id.slice(0, 8) })}</span>
        </div>
        <h1 className="mt-3 font-display text-2xl font-extrabold uppercase">{charger.name}</h1>
        <p className="mt-1 font-mono text-xs text-muted-foreground">{charger.address}</p>
        <p className="mt-2 font-mono text-sm">{t("reservation.estimated_cost")}: <b>{Number(r.estimated_cost).toLocaleString()} CLP</b></p>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <a
            href={mapsUrl}
            target="_blank"
            rel="noreferrer"
            className="brut inline-flex items-center justify-center gap-2 rounded-2xl bg-background py-3 font-display font-extrabold uppercase text-sm"
          >
            <Navigation className="size-4" strokeWidth={3} /> {t("reservation.navigate")}
          </a>
          {(r.status === "pending" || r.status === "confirmed") && (
            <button
              onClick={() => cancel.mutate()}
              disabled={cancel.isPending}
              className="brut inline-flex items-center justify-center gap-2 rounded-2xl bg-background py-3 font-display font-extrabold uppercase text-sm hover:bg-destructive hover:text-destructive-foreground"
            >
              <X className="size-4" strokeWidth={3} /> {t("reservation.cancel")}
            </button>
          )}
        </div>

        {(r.status === "confirmed" || r.status === "pending") && (
          <div className="mt-6 rounded-2xl border-2 border-ink bg-background p-4">
            <div className="mb-2 inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase text-muted-foreground">
              <QrIcon className="size-3" /> {t("reservation.checkin_title")}
            </div>
            <p className="font-mono text-xs text-muted-foreground">
              {t("reservation.checkin_desc")}
            </p>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={t("reservation.code_placeholder")}
              className="brut mt-3 block w-full rounded-2xl bg-background px-3 py-2 font-mono text-xs"
            />
            <button
              onClick={() => check.mutate()}
              disabled={!code || check.isPending}
              className="brut mt-3 w-full rounded-2xl bg-electric py-3 font-display font-extrabold uppercase text-ink disabled:opacity-50"
            >
              {check.isPending ? t("reservation.validating") : t("reservation.start_charging")}
            </button>
            {check.error && <p className="mt-2 font-mono text-xs text-destructive">{(check.error as Error).message}</p>}
          </div>
        )}
      </div>
    </main>
  );
}

function statusColor(s: string) {
  if (s === "confirmed") return "bg-electric text-ink";
  if (s === "checked_in" || s === "in_progress") return "bg-success text-ink";
  if (s === "cancelled" || s === "no_show") return "bg-destructive text-destructive-foreground";
  if (s === "completed") return "bg-muted";
  return "bg-background";
}
