import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Navigation, QrCode as QrIcon, X, Clock } from "lucide-react";
import { getReservation, cancelReservation, checkInWithQr } from "@/lib/reservations.functions";
import { formatMoney } from "@/lib/country";
import { formatDateTime } from "@/lib/format-date";
import { APP_NAME } from "@/lib/brand";
import { friendlyError } from "@/lib/errors";

export const Route = createFileRoute("/_authenticated/app/reservations/$id")({
  head: () => ({
    meta: [
      { title: `Reservation details | ${APP_NAME}` },
      { name: "description", content: "Check your booking status, the slot confirmed by the host and the assigned charger." },
      { property: "og:title", content: `Reservation details | ${APP_NAME}` },
      { property: "og:description", content: "Check your booking status, the slot confirmed by the host and the assigned charger." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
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

  if (isLoading || !r) return <div className="p-10 text-center font-mono text-xs uppercase text-muted-foreground">{t("common.loading")}</div>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const charger = (r as any).chargers as {
    name: string; address: string; latitude: number; longitude: number;
  };
  const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${charger.latitude},${charger.longitude}`;
  const canCancel = r.status === "pending" || r.status === "confirmed";
  const canCheckIn = r.status === "confirmed";

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6">
      <Link to="/app" className="mb-4 inline-block font-mono text-[10px] font-bold uppercase text-muted-foreground hover:text-foreground transition-colors">{t("reservation.back_to_map")}</Link>
      <div className="rounded-2xl border border-border bg-card p-6 shadow-lg shadow-primary/5">
        <div className="flex items-center justify-between">
          <span className={`rounded-lg border border-border px-3 py-1 font-mono text-[10px] font-bold uppercase ${statusColor(r.status)}`}>
            {t(`reservation.status_${r.status}`) ?? r.status}
          </span>
          <span className="font-mono text-[10px] uppercase text-muted-foreground">{t("reservation.id_short", { id: id.slice(0, 8) })}</span>
        </div>
        <h1 className="mt-3 font-display text-2xl font-extrabold uppercase">{charger.name}</h1>
        <p className="mt-1 font-mono text-xs text-muted-foreground">{charger.address}</p>
        <div className="mt-3 flex flex-wrap items-center gap-3 font-mono text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2 py-1">
            <Clock className="size-3" /> {formatDateTime(r.start_at)} → {formatDateTime(r.end_at)}
          </span>
        </div>
        <p className="mt-2 font-mono text-sm">{t("reservation.estimated_cost")}: <b className="text-primary">{formatMoney(r.estimated_cost)}</b></p>

        {r.status === "pending" && (
          <div className="mt-4 rounded-xl border border-primary/30 bg-primary/10 p-3 text-sm text-primary">
            {t("reservation.pending_note")}
          </div>
        )}

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <a
            href={mapsUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-border bg-background py-3 font-display font-extrabold uppercase text-sm hover:border-primary/50 transition-colors"
          >
            <Navigation className="size-4" strokeWidth={3} /> {t("reservation.navigate")}
          </a>
          {canCancel && (
            <button
              onClick={() => cancel.mutate()}
              disabled={cancel.isPending}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-border bg-background py-3 font-display font-extrabold uppercase text-sm hover:bg-destructive hover:text-destructive-foreground hover:border-destructive transition-colors"
            >
              <X className="size-4" strokeWidth={3} /> {t("reservation.cancel")}
            </button>
          )}
        </div>

        {canCheckIn && (
          <div className="mt-6 rounded-2xl border border-border bg-background p-4">
            <div className="mb-2 inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase text-muted-foreground">
              <QrIcon className="size-3" /> {t("reservation.checkin_title")}
            </div>
            <p className="font-mono text-xs text-muted-foreground">{t("reservation.checkin_desc")}</p>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={t("reservation.code_placeholder")}
              aria-label={t("reservation.checkin_title")}
              className="mt-3 block w-full rounded-2xl border border-border bg-background px-3 py-2 font-mono text-xs focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
            />
            <button
              onClick={() => check.mutate()}
              disabled={!code || check.isPending}
              className="mt-3 w-full rounded-2xl bg-primary py-3 font-display font-extrabold uppercase text-primary-foreground disabled:opacity-50 hover:bg-primary/90 transition-colors"
            >
              {check.isPending ? t("reservation.validating") : t("reservation.start_charging")}
            </button>
            {check.error && <p className="mt-2 font-mono text-xs text-destructive">{friendlyError(check.error, t)}</p>}
          </div>
        )}
      </div>
    </main>
  );
}

function statusColor(s: string) {
  if (s === "confirmed") return "bg-primary text-primary-foreground";
  if (s === "checked_in" || s === "in_progress") return "bg-success text-primary-foreground";
  if (s === "cancelled" || s === "rejected" || s === "no_show") return "bg-destructive text-destructive-foreground";
  if (s === "completed") return "bg-muted";
  if (s === "pending") return "bg-warning text-warning-foreground";
  return "bg-background";
}
