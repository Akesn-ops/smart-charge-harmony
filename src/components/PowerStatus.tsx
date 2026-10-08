import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { POWER_STATUSES, isPowerStale, powerDotClass, type PowerReport } from "@/lib/power-status";
import { setChargerPower } from "@/lib/power.functions";
import { usePowerStatuses } from "@/hooks/usePowerStatuses";

export function PowerStatusLine({ report, now = Date.now() }: { report?: PowerReport; now?: number }) {
  const { t, i18n } = useTranslation();
  const stale = isPowerStale(report, now);
  const time = report ? new Intl.DateTimeFormat(i18n.language, { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Beirut" }).format(new Date(report.changed_at)) : "";
  const label = !report ? t("power.unknown") : stale ? t("power.stale", { status: t(`power.${report.status}`) }) : report.status === "no_power" ? t("power.no_power_since", { time }) : `${t(`power.${report.status}`)} · ${t("power.now")}`;
  return <span className="inline-flex max-w-full items-start gap-1.5 text-xs text-muted-foreground"><span aria-hidden="true" className={`mt-1 size-2 shrink-0 rounded-full ${powerDotClass(report, now)}`} /><span className="whitespace-normal break-words">{label}</span></span>;
}

export function PowerStatusEditor({ chargerId }: { chargerId: string }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { reports, now, isError } = usePowerStatuses();
  const report = reports.get(chargerId);
  const update = useServerFn(setChargerPower);
  const mutation = useMutation({ mutationFn: (status: (typeof POWER_STATUSES)[number]) => update({ data: { charger_id: chargerId, status } }), onSuccess: () => { void qc.invalidateQueries({ queryKey: ["charger-power"] }); toast.success(t("power.saved")); }, onError: () => toast.error(t("power.save_failed")) });
  return <section className="mt-4 border-t border-border pt-3" aria-label={t("power.title")}>
    <h3 className="mb-2 text-sm font-semibold">{t("power.title")}</h3>
    <div className="flex flex-wrap gap-2">{POWER_STATUSES.map((status) => <Button key={status} size="sm" variant="outline" disabled={mutation.isPending} aria-pressed={report?.status === status} className={report?.status === status ? "border-foreground bg-secondary" : ""} onClick={() => mutation.mutate(status)}><span aria-hidden="true" className={`size-2 rounded-full ${status === "mains" ? "bg-mains" : status === "generator" ? "bg-generator" : "bg-no-power"}`} />{t(`power.${status}`)}</Button>)}</div>
    <div className="mt-2"><PowerStatusLine report={report} now={now} /></div>
    {isError && <p role="alert" className="mt-1 text-xs text-destructive">{t("power.load_failed")}</p>}
  </section>;
}