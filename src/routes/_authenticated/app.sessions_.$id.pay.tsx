import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { Banknote, Clock, CheckCircle2 } from "lucide-react";
import { getSession, paySessionWithWallet } from "@/lib/sessions.functions";
import { ReviewForm } from "@/components/ReviewForm";
import { ChargeReportCard } from "@/components/ChargeReport";
import { WhatsAppHelp } from "@/components/Support";
import { AcceptedPaymentMethods } from "@/components/PaymentMethods";
import { getChargerPaymentMethods } from "@/lib/payment-methods.functions";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { formatMoney, formatUsd } from "@/lib/country";
import { APP_NAME } from "@/lib/brand";
import { ChargingProgress } from "@/components/ChargingProgress";
import { friendlyError } from "@/lib/errors";

export const Route = createFileRoute("/_authenticated/app/sessions_/$id/pay")({
  head: () => ({
    meta: [
      { title: `Settle your charging session | ${APP_NAME}` },
      { name: "description", content: "See the host's meter reading and the amount due, then pay the host directly in cash or by transfer." },
      { property: "og:title", content: `Settle your charging session | ${APP_NAME}` },
      { property: "og:description", content: "See the host's meter reading and the amount due, then pay the host directly." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SessionPay,
});

function SessionPay() {
  const { t } = useTranslation();
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const walletFn = useServerFn(paySessionWithWallet);
  const methodsFn = useServerFn(getChargerPaymentMethods);
  const walletPay = useMutation({ mutationFn: () => walletFn({ data: { id } }), onSuccess: () => { void qc.invalidateQueries(); }, onError: e => toast.error(friendlyError(e, t)) });
  const getFn = useServerFn(getSession);
  const { data: s } = useQuery({
    queryKey: ["session", id, "pay"],
    queryFn: () => getFn({ data: { id } }),
    refetchInterval: 5000,
  });

  const methods = useQuery({ queryKey: ["pay-methods", s?.charger_id], enabled: !!s, queryFn: () => s ? methodsFn({ data: { chargerId: s.charger_id } }) : Promise.resolve({ methods: [] as string[], allowed: [] as string[] }) });

  if (!s) return <div className="p-10 text-center font-mono text-xs text-muted-foreground">{t("common.loading")}</div>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const c = (s as any).chargers as { name: string; currency: string; price_per_kwh: number; country?: string };
  const metered = s.metered_kwh != null ? Number(s.metered_kwh) : null;
  const amount = Number(s.final_cost ?? 0);
  const settled = s.status === "settled";

  return (
    <main className="charging-flow mx-auto w-full max-w-2xl px-5 py-8">
      <ChargingProgress step={4} />
      <div className="flow-panel">
        <h1 className="font-display text-2xl font-extrabold uppercase">{t("session.summary")}</h1>
        <p className="mt-1 font-mono text-xs text-muted-foreground">{c.name}</p>

        {metered == null ? (
          <div className="flow-note mt-5 flex items-start gap-3 border border-border bg-secondary">
            <Clock className="mt-0.5 size-5 shrink-0 text-primary" />
            <div>
              <p className="font-semibold">{t("pilot.awaiting_reading_title")}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t("pilot.awaiting_reading_body")}</p>
            </div>
          </div>
        ) : (
          <>
            <div className="mt-4 space-y-2 font-mono text-sm">
              <Row label={t("pilot.meter_reading")} value={`${metered.toFixed(2)} kWh`} />
              <Row label={t("session.price")} value={`${formatUsd(c.price_per_kwh, c.currency)}/kWh`} />
              <Row label={t("session.total")} value={formatMoney(amount, c.currency, c.country)} bold />
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">{t("pilot.reading_by_host")}</p>
            {settled && <p className="mt-3 text-sm">{t("pay_methods.used")}: {s.payment_method ? t(`pay_methods.m_${s.payment_method}`, { defaultValue: s.payment_method }) : t("pay_methods.direct")}</p>}
            {!settled && s.status === "awaiting_payment" && methods.data?.methods.includes("wallet") && <Button className="mt-4 w-full" disabled={walletPay.isPending} onClick={() => walletPay.mutate()}>{t("wallet.pay")}</Button>}
            {!settled && <div className="mt-4"><AcceptedPaymentMethods chargerId={s.charger_id} /></div>}
            {settled ? (
              <div className="flow-note mt-5 flex items-center justify-center gap-2 bg-success font-display text-lg font-bold text-primary-foreground">
                <CheckCircle2 className="size-5" /> {t("pilot.settled")}
              </div>
            ) : methods.data?.methods.some(m => m !== "wallet") ? (
              <div className="flow-note mt-5 flex items-start gap-3 border border-border bg-secondary">
                <Banknote className="mt-0.5 size-5 shrink-0 text-primary" />
                <div>
                  <p className="font-semibold">{t("pilot.pay_host_title", { amount: formatUsd(amount, c.currency) })}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{t("pilot.pay_host_body")}</p>
                  <p className="mt-2 font-mono text-[10px] uppercase text-primary">{t("pilot.awaiting_payment")}</p>
                </div>
              </div>
            ) : null}
          </>
        )}
        <div className="mt-8 border-t border-border pt-5">
          <p className="text-sm">{t("support.dispute")}</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <WhatsAppHelp context={`${APP_NAME} session ${id}`} />
            <Button asChild variant="outline"><Link to="/support" search={{ session: id, category: "payment" }}>{t("contact.write_us")}</Link></Button>
          </div>
        </div>
        <p className="mt-4 text-center text-[11px] text-muted-foreground">
          {!methods.data?.methods.includes("wallet") && t("pilot.no_processing")} <Link to="/legal" className="underline">{t("legal.link")}</Link>
        </p>
      </div>

      {(s.status === "stopped" || s.status === "awaiting_payment" || settled) && <div className="mt-6"><ChargeReportCard sessionId={id} /></div>}

      {settled && (
        <div className="mt-6">
          <ReviewForm sessionId={id} authorRole="driver" />
          <Link to="/app/history" className="mt-4 block text-center font-mono text-xs underline text-primary">
            {t("session.view_history")}
          </Link>
        </div>
      )}
    </main>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flow-summary-row">
      <span className="text-muted-foreground">{label}</span>
      <span className={bold ? "flow-amount" : "font-semibold"}><bdi dir="ltr">{value}</bdi></span>
    </div>
  );
}
