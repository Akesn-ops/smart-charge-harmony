import { Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { listPendingChargers, listRereviewChargers, markChargerReviewed, reviewCharger } from "@/lib/chargers.functions";
import { formatDateTime } from "@/lib/format-date";
import { formatUsd } from "@/lib/country";
import { Button } from "@/components/ui/button";
import { useNotificationTarget } from "@/hooks/useNotificationTarget";
import { friendlyError } from "@/lib/errors";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function ChargerReview({ c, onDone }: { c: any; onDone: () => void }) {
  const { t } = useTranslation();
  const [reason, setReason] = useState("");
  const fn = useServerFn(reviewCharger);
  const m = useMutation({
    mutationFn: (decision: "approved" | "rejected") => fn({ data: { id: c.id, decision, reason: reason || undefined } }),
    onSuccess: (_, d) => {
      toast.success(d === "approved" ? t("admin.approved") : t("admin.rejected"));
      onDone();
    },
    onError: (e) => toast.error(friendlyError(e, t)),
  });
  return (
    <div data-notification-id={c.id} className="grid gap-4 rounded-2xl border border-border bg-card p-4 sm:grid-cols-[160px_1fr]">
      {c.photo ? <img src={c.photo} alt={c.name} loading="lazy" decoding="async" width={640} height={320} className="h-40 w-full rounded-xl object-cover" /> : <div className="grid h-40 place-items-center rounded-xl bg-muted text-xs text-muted-foreground"></div>}
      <div className="min-w-0">
        <div className="text-base font-semibold">{c.name}</div>
        <div className="text-xs text-muted-foreground">{c.address} · {c.city}</div>
        <div className="mt-1 font-sans text-xs" dir="ltr">{c.power_kw} kW · {c.connector.toUpperCase()} · {formatUsd(c.price_per_kwh, c.currency)}/kWh</div>
        {c.description && <p className="mt-2 text-sm">{c.description}</p>}
        <a className="mt-1 inline-block text-xs text-primary underline" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps?q=${c.latitude},${c.longitude}`}>{t("admin.open_map")}</a>
        <textarea aria-label={t("admin.reason_ph")} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t("admin.reason_ph")} rows={2} className="mt-3 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none" />
        <div className="grid grid-cols-2 gap-2 mt-3">
          <Button onClick={() => m.mutate("approved")} disabled={m.isPending} variant="default">{t("admin.approve")}</Button>
          <Button onClick={() => m.mutate("rejected")} disabled={m.isPending || reason.trim().length < 3} variant="destructive">{t("admin.reject")}</Button>
        </div>
      </div>
    </div>
  );
}

type RereviewCharger = Awaited<ReturnType<typeof listRereviewChargers>>[number];

export function RereviewRow({ c, onDone }: { c: RereviewCharger; onDone: () => void }) {
  const { t } = useTranslation();
  const fn = useServerFn(markChargerReviewed);
  const m = useMutation({
    mutationFn: () => fn({ data: { id: c.id } }),
    onSuccess: () => {
      toast.success(t("admin.rereview_done"));
      onDone();
    },
    onError: (e) => toast.error(friendlyError(e, t)),
  });
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="text-base font-semibold">{c.name}</div>
      <div className="text-xs text-muted-foreground">{c.address} · {c.city}</div>
      <div className="mt-1 font-sans text-xs" dir="ltr">{c.power_kw} kW · {c.connector.toUpperCase()} · {formatUsd(c.price_per_kwh, c.currency)}/kWh</div>
      <p className="mt-2 text-sm font-semibold">{t("admin.rereview_changed")}</p>
      <p className="text-xs text-muted-foreground">{formatDateTime(c.needs_rereview_at)}</p>
      {c.photos.length > 0 ? (
        <div className="admin-review-photos mt-3 grid grid-cols-2 gap-2">
          {c.photos.map((url) => <img key={url} src={url} alt={c.name} loading="lazy" decoding="async" width={160} height={120} className="aspect-[4/3] h-auto w-full min-w-0 rounded-lg object-cover" />)}
        </div>
      ) : (
        <p className="mt-3 text-xs text-muted-foreground"></p>
      )}
      {c.access_note && <p className="mt-3 whitespace-pre-line rounded-xl bg-muted p-3 text-sm">{c.access_note}</p>}
      <div className="mt-3 grid gap-3 sm:flex sm:items-center">
        <Link to="/chargers/$id" params={{ id: c.id }} target="_blank" rel="noopener noreferrer" className="text-xs text-primary underline">{t("admin.rereview_open")}</Link>
        <Button onClick={() => m.mutate()} disabled={m.isPending} variant="default">{t("admin.rereview_mark")}</Button>
      </div>
    </div>
  );
}
