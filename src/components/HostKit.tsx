import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Check, Circle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ShareLink, chargerShareUrl } from "@/components/ShareLink";
import { appName } from "@/lib/brand";
import { HOURS_CONFIRMED_EVENT, hoursConfirmed, markHoursConfirmed, powerSetToday } from "@/lib/host-kit";
import type { PowerReport } from "@/lib/power-status";

export type HostSetupFacts = { id: string; photos: number; accessNote: boolean; hoursSet: boolean; paymentMethods: number };

function useHoursConfirmed(chargerId: string) {
  // Read after hydration so the server render and first client render agree.
  const [confirmed, setConfirmed] = useState(false);
  useEffect(() => {
    const sync = () => setConfirmed(hoursConfirmed(chargerId));
    sync();
    window.addEventListener(HOURS_CONFIRMED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(HOURS_CONFIRMED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [chargerId]);
  return confirmed;
}

const linkClass = "host-setup-action shrink-0 text-xs font-semibold text-primary";

/** Host-only setup progress for one charger; rendered on the host dashboard only. */
export function SetupChecklist({
  chargerId,
  approvalStatus,
  facts,
  power,
  timeZone,
  now,
  hideWhenComplete = false,
}: {
  hideWhenComplete?: boolean;
  chargerId: string;
  approvalStatus: string;
  facts?: HostSetupFacts;
  power?: PowerReport;
  timeZone?: string;
  now: number;
}) {
  const { t } = useTranslation();
  const confirmed = useHoursConfirmed(chargerId);
  if (!facts) return null;
  const params = { id: chargerId };
  const edit = (hash: string, label = t("host_kit.go")) => (
    <Button asChild variant="ghost" size="sm" className={linkClass}><Link to="/host/chargers/$id/edit" params={params} hash={hash || undefined}>
      {label} <span aria-hidden className="inline-block rtl:-scale-x-100">→</span>
    </Link></Button>
  );
  const here = (hash: string) => (
    <Button asChild variant="ghost" size="sm" className={linkClass}><Link to="/host/chargers/$id" params={params} hash={hash}>
      {t("host_kit.go")} <span aria-hidden className="inline-block rtl:-scale-x-100">→</span>
    </Link></Button>
  );
  const hoursDone = facts.hoursSet || confirmed;
  const steps: { key: string; label: string; done: boolean; action?: React.ReactNode }[] = [
    { key: "photos", label: t("host_kit.step_photos"), done: facts.photos > 0, action: edit("charger-photos") },
    { key: "access", label: t("host_kit.step_access"), done: facts.accessNote, action: edit("access-note") },
    { key: "power", label: t("host_kit.step_power"), done: powerSetToday(power?.reported_at, timeZone, now), action: here(`power-${chargerId}`) },
    { key: "payments", label: t("host_kit.step_payments"), done: facts.paymentMethods > 0, action: here(`payments-${chargerId}`) },
    {
      key: "hours",
      label: t("host_kit.step_hours"),
      done: hoursDone,
      action: (
        <span className="grid justify-items-end gap-1 sm:flex sm:flex-wrap sm:items-center">
          <Button variant="ghost" size="sm" type="button" onClick={() => markHoursConfirmed(chargerId)} className={linkClass}>
            {t("host_kit.confirm_24h")}
          </Button>
          {edit("hours-title", t("host_kit.set_hours"))}
        </span>
      ),
    },
    {
      key: "approval",
      label: t("host_kit.step_approval"),
      done: approvalStatus === "approved",
      action:
        approvalStatus === "rejected" ? (
          edit("", t("host_kit.approval_rejected"))
        ) : (
          <span className="shrink-0 font-mono text-[10px] uppercase text-muted-foreground">{t("host_kit.approval_pending")}</span>
        ),
    },
  ];
  const done = steps.filter((s) => s.done).length;
  const pct = Math.round((done / steps.length) * 100);
  if (hideWhenComplete && done === steps.length) return null;
  return (
    <section className="host-setup mt-5 border-t border-border pt-5" aria-label={t("host_kit.setup_title")}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <h3 className="text-sm font-semibold">{t("host_kit.setup_title")}</h3>
        <span className="max-w-28 text-end text-xs text-muted-foreground">
          {done === steps.length ? t("host_kit.setup_complete") : t("host_kit.setup_progress", { done, total: steps.length })}
        </span>
      </div>
      <div
        className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={steps.length}
        aria-valuenow={done}
        aria-label={t("host_kit.setup_progress", { done, total: steps.length })}
      >
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
      </div>
      {done < steps.length && (
        <ul className="mt-3 space-y-1.5">
          {steps.map((s) => (
            <li key={s.key} data-next={!s.done && s.key === steps.find((step) => !step.done)?.key} className="host-setup-row grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-sm">
              <span className={`inline-flex min-w-0 items-center gap-2 ${s.done ? "text-muted-foreground" : ""}`}>
                {s.done ? (
                  <Check className="size-3.5 shrink-0 text-success" strokeWidth={3} aria-hidden />
                ) : (
                  <Circle className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                )}
                <span>{s.label}</span>
                <span className="sr-only">{s.done ? t("host_kit.done") : t("host_kit.todo")}</span>
              </span>
              {!s.done && s.action}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Share card for an approved charger: the charger link carrying the host's share code. */
export function ShareChargerCard({ chargerId, name, shareCode }: { chargerId: string; name: string; shareCode: string }) {
  const { t, i18n } = useTranslation();
  const url = chargerShareUrl(chargerId, shareCode);
  const message = t("host_kit.share_message", { name, app: appName(i18n.language) });
  return (
    <section className="host-share mt-5 border-t border-border pt-5" aria-label={t("host_kit.share_title")}>
      <h3 className="text-sm font-semibold">{t("host_kit.share_title")}</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("host_kit.share_help")}</p>
      <p className="mt-3 rounded-lg bg-secondary px-3 py-3 text-sm leading-relaxed">
        <span className="mb-1 block text-xs font-semibold text-muted-foreground">{t("host_kit.suggested_message")}</span>
        {message}
      </p>
      <div className="mt-2">
        <ShareLink url={url} message={message} />
      </div>
    </section>
  );
}
