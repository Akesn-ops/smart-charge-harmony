import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Check, Circle } from "lucide-react";
import { ShareLink, chargerShareUrl } from "@/components/ShareLink";
import { APP_NAME } from "@/lib/brand";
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

const linkClass = "shrink-0 font-mono text-[10px] font-bold uppercase text-primary hover:underline";

/** Host-only setup progress for one charger; rendered on the host dashboard only. */
export function SetupChecklist({
  chargerId,
  approvalStatus,
  facts,
  power,
  timeZone,
  now,
}: {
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
    <Link to="/host/chargers/$id/edit" params={params} hash={hash || undefined} className={linkClass}>
      {label} <span aria-hidden className="inline-block rtl:-scale-x-100">→</span>
    </Link>
  );
  const here = (hash: string) => (
    <Link to="/host" hash={hash} className={linkClass}>
      {t("host_kit.go")} <span aria-hidden className="inline-block rtl:-scale-x-100">→</span>
    </Link>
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
        <span className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
          <button type="button" onClick={() => markHoursConfirmed(chargerId)} className={linkClass}>
            {t("host_kit.confirm_24h")}
          </button>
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
  return (
    <section className="mt-3 rounded-xl border border-border bg-background p-3" aria-label={t("host_kit.setup_title")}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{t("host_kit.setup_title")}</h3>
        <span className="font-mono text-[10px] uppercase text-muted-foreground">
          {done === steps.length ? t("host_kit.setup_complete") : t("host_kit.setup_progress", { done, total: steps.length })}
        </span>
      </div>
      <div
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"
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
            <li key={s.key} className="flex items-center justify-between gap-3 text-xs">
              <span className={`inline-flex items-center gap-2 ${s.done ? "text-muted-foreground line-through" : ""}`}>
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
  const { t } = useTranslation();
  const url = chargerShareUrl(chargerId, shareCode);
  const message = t("host_kit.share_message", { name, app: APP_NAME });
  return (
    <section className="mt-3 rounded-xl border border-border bg-background p-3" aria-label={t("host_kit.share_title")}>
      <h3 className="text-sm font-semibold">{t("host_kit.share_title")}</h3>
      <p className="mt-1 text-xs text-muted-foreground">{t("host_kit.share_help")}</p>
      <p className="mt-2 rounded-lg bg-muted px-3 py-2 text-xs">
        <span className="block font-mono text-[10px] font-bold uppercase text-muted-foreground">{t("host_kit.suggested_message")}</span>
        {message}
      </p>
      <div className="mt-2">
        <ShareLink url={url} message={message} />
      </div>
    </section>
  );
}
