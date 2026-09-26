import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { getSession, settleSession, getWallet } from "@/lib/sessions.functions";
import { ReviewForm } from "@/components/ReviewForm";
import { formatMoney, roundMoney } from "@/lib/country";

export const Route = createFileRoute("/_authenticated/app/sessions_/$id/pay")({
  head: () => ({
    meta: [
      { title: "Pay for your charging session | ChargeLink Lebanon" },
      { name: "description", content: "Close your charging session and pay with your USD wallet balance in one step." },
      { property: "og:title", content: "Pay for your charging session | ChargeLink Lebanon" },
      { property: "og:description", content: "Close your charging session and pay with your USD wallet balance in one step." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SessionPay,
});

function SessionPay() {
  const { t } = useTranslation();
  const { id } = Route.useParams();
  const [paid, setPaid] = useState(false);

  const getFn = useServerFn(getSession);
  const settleFn = useServerFn(settleSession);
  const { data: s } = useQuery({
    queryKey: ["session", id, "pay"],
    queryFn: () => getFn({ data: { id } }),
  });
  const { data: wallet, refetch: refetchWallet } = useQuery({
    queryKey: ["wallet-me"],
    queryFn: () => getWallet(),
  });
  const pay = useMutation({
    mutationFn: () => settleFn({ data: { id } }),
    onSuccess: () => {
      setPaid(true);
      void refetchWallet();
    },
  });

  if (!s) return <div className="p-10 text-center font-mono text-xs text-muted-foreground">{t("common.loading")}</div>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const c = (s as any).chargers as { name: string; currency: string; price_per_kwh?: number };
  // Same formula as the database settlement: live_kwh x price, rounded to cents.
  const cost =
    c.price_per_kwh != null
      ? roundMoney(Number(s.live_kwh ?? 0) * Number(c.price_per_kwh))
      : roundMoney(s.final_cost ?? s.total_cost ?? 0);
  const bal = Number(wallet?.balance ?? 0);

  return (
    <main className="mx-auto w-full max-w-md px-4 py-6">
      <div className="rounded-2xl border border-border bg-card p-6 shadow-lg shadow-primary/5">
        <h1 className="font-display text-2xl font-extrabold uppercase">{t("session.summary")}</h1>
        <p className="mt-1 font-mono text-xs text-muted-foreground">{c.name}</p>
        <div className="mt-4 space-y-2 font-mono text-sm">
          <Row label={t("session.energy")} value={`${Number(s.live_kwh).toFixed(2)} kWh`} />
          <Row label={t("session.total")} value={formatMoney(cost, c.currency)} bold />
          <Row label={t("session.your_wallet")} value={formatMoney(bal, wallet?.currency ?? "USD")} />
        </div>

        {!paid ? (
          <>
            <button
              onClick={() => pay.mutate()}
              disabled={pay.isPending || cost <= 0 || bal < cost}
              className="mt-6 w-full rounded-2xl bg-primary py-3 font-display font-extrabold uppercase text-primary-foreground disabled:opacity-50 hover:bg-primary/90 transition-colors"
            >
              {pay.isPending
                ? t("session.processing")
                : bal < cost
                  ? t("session.insufficient_balance")
                  : t("session.pay_amount", { amount: formatMoney(cost, c.currency), currency: "" })}
            </button>
            <p className="mt-2 text-center font-mono text-[10px] uppercase text-muted-foreground">
              {t("session.simulated_pay_note")}
            </p>
            {pay.error && <p className="mt-2 font-mono text-xs text-destructive">{(pay.error as Error).message}</p>}
          </>
        ) : (
          <div className="mt-6 rounded-2xl bg-success p-4 text-center font-display text-lg font-extrabold uppercase text-primary-foreground">
            {t("session.payment_confirmed")}
          </div>
        )}
      </div>

      {paid && (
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
    <div className="flex justify-between border-b border-border py-1">
      <span className="text-muted-foreground">{label}</span>
      <span className={bold ? "font-display text-lg font-extrabold text-primary" : ""}>{value}</span>
    </div>
  );
}
