import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { confirmOfflinePayment, stopSession, submitMeterReading } from "@/lib/sessions.functions";
import { getChargerPaymentMethods } from "@/lib/payment-methods.functions";
import { Button } from "@/components/ui/button";
import { formatMoney, formatUsd, METER_KWH_MAX, METER_KWH_MIN, roundMoney } from "@/lib/country";
import { friendlyError } from "@/lib/errors";

type S = {
  id: string;
  charger_id: string;
  status: string;
  live_kwh: number | null;
  metered_kwh: number | null;
  final_cost: number | null;
  driver_name: string | null;
  chargers: { name: string; price_per_kwh: number } | null;
};

/** Host side of a session: stop, enter the real meter reading, confirm the driver paid. */
export function HostSessionCard({ s, refetch }: { s: S; refetch: () => void }) {
  const { t } = useTranslation();
  const [method, setMethod] = useState("");
  const methodsFn = useServerFn(getChargerPaymentMethods);
  const methods = useQuery({ queryKey: ["pay-methods", s.charger_id], queryFn: () => methodsFn({ data: { chargerId: s.charger_id } }) });
  const price = Number(s.chargers?.price_per_kwh ?? 0);
  const [kwh, setKwh] = useState(s.metered_kwh != null ? String(s.metered_kwh) : "");
  const n = Number(kwh);
  const valid = kwh !== "" && Number.isFinite(n) && n >= METER_KWH_MIN && n <= METER_KWH_MAX && /^\d+(\.\d{1,2})?$/.test(kwh);
  const preview = valid ? roundMoney(n * price) : null;
  const onErr = (e: unknown) => toast.error(friendlyError(e, t));

  const stopFn = useServerFn(stopSession);
  const readFn = useServerFn(submitMeterReading);
  const payFn = useServerFn(confirmOfflinePayment);
  const stop = useMutation({ mutationFn: () => stopFn({ data: { id: s.id } }), onSuccess: refetch, onError: onErr });
  const read = useMutation({ mutationFn: () => readFn({ data: { id: s.id, kwh: n } }), onSuccess: refetch, onError: onErr });
  const paid = useMutation({
    mutationFn: () => payFn({ data: { id: s.id, method } }),
    onSuccess: () => {
      toast.success(t("pilot.settled"));
      refetch();
    },
    onError: onErr,
  });

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-display font-extrabold uppercase">{s.chargers?.name}</div>
          <div dir="auto" className="text-xs text-muted-foreground">{s.driver_name ?? t("host.driver_name_unavailable")}</div>
        </div>
        <span className="rounded-lg border border-border px-3 py-1 font-mono text-[10px] font-bold uppercase">{t(`pilot.status_${s.status}`)}</span>
      </div>

      {s.status === "active" && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground" dir="auto">
            {t("pilot.estimate_label")}: <span dir="ltr">{Number(s.live_kwh ?? 0).toFixed(1)} kWh</span>
          </p>
          <button onClick={() => stop.mutate()} disabled={stop.isPending} className="rounded-xl bg-destructive px-3 py-1.5 font-mono text-[10px] font-bold uppercase text-destructive-foreground disabled:opacity-50">
            {t("session.stop")}
          </button>
        </div>
      )}

      {(s.status === "stopped" || s.status === "awaiting_payment") && (
        <form
          className="mt-3 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) read.mutate();
          }}
        >
          <label className="block">
            <span className="font-mono text-[10px] font-bold uppercase text-muted-foreground">{t("pilot.enter_reading")}</span>
            <div className="mt-1 flex gap-2">
              <input
                type="number"
                inputMode="decimal"
                min={METER_KWH_MIN}
                max={METER_KWH_MAX}
                step={0.01}
                dir="ltr"
                value={kwh}
                onChange={(e) => setKwh(e.target.value)}
                placeholder="12.34"
                className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:border-primary focus:outline-none"
              />
              <button type="submit" disabled={!valid || read.isPending} className="shrink-0 rounded-xl bg-primary px-3 py-2 font-mono text-[10px] font-bold uppercase text-primary-foreground disabled:opacity-50">
                {s.metered_kwh != null ? t("pilot.update_reading") : t("pilot.save_reading")}
              </button>
            </div>
          </label>
          <p className="text-[11px] text-muted-foreground">
            {t("pilot.reading_help", { min: METER_KWH_MIN, max: METER_KWH_MAX })}
            {preview != null && (
              <>
                {" "}
                <span dir="ltr" className="font-semibold text-foreground">= {formatUsd(preview)}</span>
              </>
            )}
          </p>
        </form>
      )}

      {s.status === "awaiting_payment" && s.final_cost != null && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/40 bg-primary/10 p-3">
          <p className="text-sm" dir="auto">
            {t("pilot.collect")}: <span dir="ltr" className="font-extrabold">{formatMoney(s.final_cost)}</span>
          </p>
          <label className="text-sm">{t("pay_methods.used")}<select aria-label={t("pay_methods.used")} className="ms-2 rounded-md border border-border bg-background p-2" value={method} onChange={e => setMethod(e.target.value)}><option value="">—</option>{methods.data?.methods.filter(m => m !== "wallet").map(m => <option key={m} value={m}>{t(`pay_methods.m_${m}`, { defaultValue: m })}</option>)}</select></label>
          <Button onClick={() => paid.mutate()} disabled={paid.isPending || !method || !methods.data?.methods.includes(method)} className="rounded-xl bg-success px-3 py-1.5 font-mono text-[10px] font-bold uppercase text-primary-foreground disabled:opacity-50">
            {t("pilot.confirm_received")}
          </Button>
        </div>
      )}
    </div>
  );
}
