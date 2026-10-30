import { Link } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { listPendingChargers, listRereviewChargers, markChargerReviewed, reviewCharger } from "@/lib/chargers.functions";
import { formatUsd } from "@/lib/country";
import { Button } from "@/components/ui/button";
import { friendlyError } from "@/lib/errors";
import { ConnectorIcon } from "@/components/ConnectorPicker";
import { plugPowerWarning } from "@/lib/charger-checks";

export function ChargerReview({ c, onDone }: { c: Awaited<ReturnType<typeof listPendingChargers>>[number]; onDone: () => void }) {
  const { t } = useTranslation();
  const [reason, setReason] = useState("");
  const powerWarning = plugPowerWarning(c.connector, Number(c.power_kw));
  const fn = useServerFn(reviewCharger);
  const m = useMutation({
    mutationFn: (decision: "approved" | "rejected") => fn({ data: { id: c.id, decision, reason: reason || undefined } }),
    onSuccess: (_, d) => {
      toast.success(d === "approved" ? t("admin.approved") : t("admin_review.change_sent"));
      onDone();
    },
    onError: (e) => toast.error(friendlyError(e, t)),
  });
  const labelled = [
    ...c.photos.map((url, i) => ({ url, label: i === 0 ? t("admin_review.parking") : t("charger_page.photos") })),
    ...(c.platePhoto ? [{ url: c.platePhoto, label: t("host_flow.plate_label") }] : []),
    ...(c.powerPhoto ? [{ url: c.powerPhoto, label: t("host_flow.power_label") }] : []),
  ];
  return (
    <div data-notification-id={c.id} className="space-y-3">
      <div className="text-sm text-muted-foreground">{[c.address, c.city].filter(Boolean).join(" · ")}</div>
      <div className="flex flex-wrap items-center gap-2 text-sm" dir="ltr">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1"><ConnectorIcon plug={c.connector} className="size-5" />{t(`plugs.name_${c.connector}`)}</span>
        <span className="rounded-full border border-border px-2.5 py-1 font-semibold">{c.power_kw} kW</span>
        <span className="rounded-full border border-border px-2.5 py-1">{formatUsd(c.price_per_kwh, c.currency)}/kWh</span>
      </div>
      {powerWarning && <p className="rounded-md bg-warning/15 px-3 py-2 text-sm text-warning">{t(`admin_review.warn_${powerWarning}`)}</p>}
      {!c.platePhoto && <p className="rounded-md bg-warning/15 px-3 py-2 text-sm text-warning">{t("admin_review.no_plate")}</p>}
      {labelled.length > 0 && <div className="admin-review-photos grid grid-cols-2 gap-2 sm:grid-cols-3">
        {labelled.map((p) => <figure key={p.url} className="min-w-0">
          <a href={p.url} target="_blank" rel="noopener noreferrer"><img src={p.url} alt={p.label} loading="lazy" decoding="async" width={240} height={180} className="aspect-[4/3] w-full rounded-lg object-cover" /></a>
          <figcaption className="mt-1 text-xs text-muted-foreground">{p.label}</figcaption>
        </figure>)}
      </div>}
      {c.description && <p className="text-sm">{c.description}</p>}
      {c.accessNote && <p className="whitespace-pre-line rounded-lg bg-muted p-3 text-sm">{c.accessNote}</p>}
      <a className="inline-block text-sm text-primary underline" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps?q=${c.latitude},${c.longitude}`}>{t("admin.open_map")}</a>
      <textarea aria-label={t("admin_review.change_reason")} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t("admin_review.change_reason")} rows={2} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-base focus:border-primary focus:outline-none" />
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={() => m.mutate("approved")} disabled={m.isPending} variant="default" className="min-h-12">{t("admin.approve")}</Button>
        <Button onClick={() => m.mutate("rejected")} disabled={m.isPending || reason.trim().length < 3} variant="outline" className="min-h-12">{t("admin_review.ask_change")}</Button>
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
    <div className="space-y-3">
      <div className="text-base font-semibold">{c.name}</div>
      <div className="text-xs text-muted-foreground">{[c.address, c.city].filter(Boolean).join(" · ")}</div>
      <div className="mt-1 text-xs" dir="ltr">{c.power_kw} kW · {c.connector} · {formatUsd(c.price_per_kwh)}/kWh</div>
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
