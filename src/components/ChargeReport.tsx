import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { friendlyError } from "@/lib/errors";
import { getMyChargeReport, saveChargeReport } from "@/lib/charge-reports.functions";
import { lastWorkedAge } from "@/lib/last-worked";

/** After a session: two taps tell the next driver whether this charger works and on what power. */
export function ChargeReportCard({ sessionId }: { sessionId: string }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const getFn = useServerFn(getMyChargeReport);
  const saveFn = useServerFn(saveChargeReport);
  const q = useQuery({ queryKey: ["charge-report", sessionId], queryFn: () => getFn({ data: { sessionId } }) });
  const [worked, setWorked] = useState(false);
  const save = useMutation({
    mutationFn: (v: { worked: boolean; power: "mains" | "generator" | null }) => saveFn({ data: { sessionId, ...v } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["charge-report", sessionId] });
      void qc.invalidateQueries({ queryKey: ["charger-power"] });
      void qc.invalidateQueries({ queryKey: ["charger-last-worked"] });
    },
  });
  if (!q.isSuccess) return null;
  if (q.data.answered) {
    return <p className="flex items-center gap-2 rounded-lg border border-border bg-card p-4 text-sm"><CheckCircle2 className="size-5 shrink-0 text-primary" />{t("charge_report.thanks")}</p>;
  }
  return (
    <section className="rounded-lg border border-border bg-card p-4" aria-label={t("charge_report.question")}>
      <h2 className="text-base font-semibold">{worked ? t("charge_report.power_question") : t("charge_report.question")}</h2>
      {!worked ? (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button className="min-h-12" disabled={save.isPending} onClick={() => setWorked(true)}>{t("charge_report.yes")}</Button>
          <Button className="min-h-12" variant="outline" disabled={save.isPending} onClick={() => save.mutate({ worked: false, power: null })}>{t("charge_report.no")}</Button>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Button className="min-h-12 whitespace-normal" variant="outline" disabled={save.isPending} onClick={() => save.mutate({ worked: true, power: "mains" })}><span aria-hidden className="size-2 rounded-full bg-mains" />{t("charge_report.grid")}</Button>
          <Button className="min-h-12 whitespace-normal" variant="outline" disabled={save.isPending} onClick={() => save.mutate({ worked: true, power: "generator" })}><span aria-hidden className="size-2 rounded-full bg-generator" />{t("charge_report.generator")}</Button>
          <Button className="min-h-12 whitespace-normal" variant="ghost" disabled={save.isPending} onClick={() => save.mutate({ worked: true, power: null })}>{t("charge_report.not_sure")}</Button>
        </div>
      )}
      {save.error && <p role="alert" className="mt-2 text-sm text-destructive">{friendlyError(save.error, t)}</p>}
    </section>
  );
}

/** "Charged fine 40 min ago" from the latest driver answer; nothing when there is none or it is old. */
export function LastWorkedLine({ at, now = Date.now(), className = "" }: { at?: string; now?: number; className?: string }) {
  const { t, i18n } = useTranslation();
  const age = lastWorkedAge(at, now);
  if (!age) return null;
  let ago: string;
  try { ago = new Intl.RelativeTimeFormat(i18n.language, { numeric: "auto" }).format(-age.value, age.unit); }
  catch { ago = new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(-age.value, age.unit); }
  return <span className={`inline-flex items-center gap-1.5 text-xs text-muted-foreground ${className}`}><CheckCircle2 aria-hidden className="size-3.5 shrink-0 text-primary" />{t("charge_report.worked_ago", { ago })}</span>;
}
