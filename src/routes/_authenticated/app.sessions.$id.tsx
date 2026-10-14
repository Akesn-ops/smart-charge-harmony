import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Zap, Square } from "lucide-react";
import { getSession, tickSession, stopSession } from "@/lib/sessions.functions";
import { formatUsd, roundMoney } from "@/lib/country";
import { ChargingProgress } from "@/components/ChargingProgress";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/lib/brand";

export const Route = createFileRoute("/_authenticated/app/sessions/$id")({
  head: () => ({
    meta: [
      { title: `Live charging session | ${APP_NAME}` },
      { name: "description", content: "Follow energy delivered, elapsed time and estimated cost of your charging session in real time." },
      { property: "og:title", content: `Live charging session | ${APP_NAME}` },
      { property: "og:description", content: "Follow energy delivered, elapsed time and estimated cost of your charging session in real time." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SessionLive,
});

function SessionLive() {
  const { t } = useTranslation();
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const getFn = useServerFn(getSession);
  const tickFn = useServerFn(tickSession);
  const stopFn = useServerFn(stopSession);

  const { data: s, refetch } = useQuery({
    queryKey: ["session", id],
    queryFn: () => getFn({ data: { id } }),
    refetchInterval: 3000,
  });

  useEffect(() => {
    if (s?.status !== "active") return;
    const tm = setInterval(() => {
      void tickFn({ data: { id } }).then(() => refetch());
    }, 4000);
    return () => clearInterval(tm);
  }, [id, s?.status, tickFn, refetch]);

  const stop = useMutation({
    mutationFn: () => stopFn({ data: { id } }),
    onSuccess: () => navigate({ to: "/app/sessions/$id/pay", params: { id } }),
  });

  if (!s) return <div className="p-10 text-center font-mono text-xs text-muted-foreground">{t("common.loading")}</div>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const c = (s as any).chargers as { name: string; power_kw: number; price_per_kwh: number; currency: string };
  const kwh = Number(s.live_kwh ?? 0);
  const pct = Number(s.live_percent ?? 0);
  const est = roundMoney(kwh * c.price_per_kwh);

  return (
    <main className="charging-flow mx-auto w-full max-w-2xl px-5 py-8">
      <ChargingProgress step={s.status === "active" ? 3 : 4} />
      <div className="flow-panel">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="rounded-lg bg-primary px-3 py-1 font-mono text-[10px] font-bold uppercase text-primary-foreground">
            {s.status === "active" ? t("session.charging") : t(`pilot.status_${s.status}`)}
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-primary">
            <Zap className="size-3" strokeWidth={3} /> {c.power_kw} kW
          </span>
        </div>
        <h1 className="mt-3 font-display text-2xl font-extrabold uppercase">{c.name}</h1>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <Big label={t("pilot.energy_estimate")} value={`${kwh.toFixed(1)} kWh`} />
          <Big label={t("session.battery")} value={`${pct.toFixed(0)}%`} />
          <Big label={t("pilot.cost_estimate")} value={formatUsd(est)} />
          <Big label={t("session.price")} value={`${formatUsd(c.price_per_kwh)}/kWh`} />
        </div>

        <p className="mt-3 text-[11px] text-muted-foreground">{t("pilot.estimate_note")}</p>

        <div className="mt-6 h-3 overflow-hidden rounded-full border border-primary bg-surface/50">
          <div className="h-full bg-primary transition-all" style={{ width: `${Math.min(100, pct)}%` }} />
        </div>

        {s.status === "active" && (
          <Button
            onClick={() => stop.mutate()}
            disabled={stop.isPending}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-destructive py-3 font-display font-extrabold uppercase text-destructive-foreground disabled:opacity-50 hover:bg-destructive/90 transition-colors"
          >
            <Square className="size-4" strokeWidth={3} fill="currentColor" />
            {stop.isPending ? t("session.stopping") : t("session.stop")}
          </Button>
        )}
        {(s.status === "stopped" || s.status === "awaiting_payment" || s.status === "settled") && (
          <Button
            onClick={() => navigate({ to: "/app/sessions/$id/pay", params: { id } })}
            className="mt-6 w-full rounded-2xl bg-primary py-3 font-display font-extrabold uppercase text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            {t("session.go_to_pay")}
          </Button>
        )}
      </div>
    </main>
  );
}

function Big({ label, value }: { label: string; value: string }) {
  return (
    <div className="flow-metric">
      <div className="flow-metric-label">{label}</div>
      <div className="flow-metric-value"><bdi dir="ltr">{value}</bdi></div>
    </div>
  );
}
