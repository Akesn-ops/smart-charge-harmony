import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { POWER_STATUSES, isPowerStale, powerDotClass, type PowerReport } from "@/lib/power-status";
import { setChargerPower } from "@/lib/power.functions";
import { usePowerStatuses } from "@/hooks/usePowerStatuses";
import { COUNTRIES, COUNTRY_CODE } from "@/lib/country";

function reportTime(value: string, language: string, timeZone?: string) {
  const options: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit", hour12: false };
  try {
    return new Intl.DateTimeFormat(language, { ...options, timeZone }).format(new Date(value));
  } catch {
    return new Intl.DateTimeFormat(language, options).format(new Date(value));
  }
}

/** Report times follow the charger's country time zone (the account country when not given). */
export function PowerStatusLine({ report, now = Date.now(), timeZone }: { report?: PowerReport; now?: number; timeZone?: string }) {
  const { t, i18n } = useTranslation();
  const stale = isPowerStale(report, now);
  const time = report ? reportTime(report.changed_at, i18n.language, timeZone ?? COUNTRIES[COUNTRY_CODE]?.timeZone) : "";
  const label = !report ? t("power.unknown") : stale ? t("power.stale", { status: t(`power.${report.status}`) }) : report.status === "no_power" ? t("power.no_power_since", { time }) : `${t(`power.${report.status}`)} · ${t("power.now")}`;
  return <span className="inline-flex max-w-full items-start gap-1.5 text-xs text-muted-foreground"><span aria-hidden="true" className={`mt-1 size-2 shrink-0 rounded-full ${powerDotClass(report, now)}`} /><span className="whitespace-normal break-words">{label}</span></span>;
}

export function PowerStatusEditor({ chargerId, timeZone, bare }: { chargerId: string; timeZone?: string; bare?: boolean }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { reports, now, isError } = usePowerStatuses();
  const report = reports.get(chargerId);
  const update = useServerFn(setChargerPower);
  const mutation = useMutation({ mutationFn: (status: (typeof POWER_STATUSES)[number]) => update({ data: { charger_id: chargerId, status } }), onSuccess: () => { void qc.invalidateQueries({ queryKey: ["charger-power"] }); toast.success(t("power.saved")); }, onError: () => toast.error(t("power.save_failed")) });
  return <section className={bare ? "" : "mt-4 border-t border-border pt-3"} aria-label={t("power.title")}>
    {!bare && <h3 className="mb-2 text-sm font-semibold">{t("power.title")}</h3>}
    <div className="flex flex-wrap gap-2">{POWER_STATUSES.map((status) => <Button key={status} size="sm" variant="outline" disabled={mutation.isPending} aria-pressed={report?.status === status} className={report?.status === status ? "border-foreground bg-secondary" : ""} onClick={() => mutation.mutate(status)}><span aria-hidden="true" className={`size-2 rounded-full ${status === "mains" ? "bg-mains" : status === "generator" ? "bg-generator" : "bg-no-power"}`} />{t(`power.${status}`)}</Button>)}</div>
    <div className="mt-2"><PowerStatusLine report={report} now={now} timeZone={timeZone} /></div>
    {isError && <p role="alert" className="mt-1 text-xs text-destructive">{t("power.load_failed")}</p>}
  </section>;
}