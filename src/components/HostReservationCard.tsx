import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { Check, X, UserX } from "lucide-react";
import { toast } from "sonner";
import { confirmReservation, rejectReservation, markNoShow } from "@/lib/reservations.functions";
import { formatUsd } from "@/lib/country";
import { formatDateTime } from "@/lib/format-date";
import { friendlyError } from "@/lib/errors";

export function ReservationCard({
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

  const confirm = useMutation({ mutationFn: () => confirmFn({ data: { id: r.id } }), onSuccess: () => refetch(), onError: (e) => toast.error(friendlyError(e, t)) });
  const reject = useMutation({ mutationFn: () => rejectFn({ data: { id: r.id } }), onSuccess: () => refetch(), onError: (e) => toast.error(friendlyError(e, t)) });
  const noShow = useMutation({ mutationFn: () => noShowFn({ data: { id: r.id } }), onSuccess: () => refetch(), onError: (e) => toast.error(friendlyError(e, t)) });

  const statusI18n = t(`reservation.status_${r.status}`) ?? r.status;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card p-3">
      <div>
        <div className="font-display font-extrabold uppercase">{chargerName ?? t("host.charger")}</div>
        <div className="font-mono text-[10px] uppercase text-muted-foreground">
          <span dir="auto">{r.driver_name ?? t("host.driver_name_unavailable")}</span> · {formatDateTime(r.start_at)}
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
