import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { listHostEarnings, getWallet } from "@/lib/sessions.functions";
import { TrendingUp } from "lucide-react";

export const Route = createFileRoute("/_authenticated/host/earnings")({
  head: () => ({
    meta: [
      { title: "Ingresos del anfitrión | ChargeLink" },
      { name: "description", content: "Sigue tus ingresos por cargador, sesiones cobradas y evolución mes a mes." },
      { property: "og:title", content: "Ingresos del anfitrión | ChargeLink" },
      { property: "og:description", content: "Sigue tus ingresos por cargador, sesiones cobradas y evolución mes a mes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HostEarnings,
});

function HostEarnings() {
  const { t } = useTranslation();
  const eFn = useServerFn(listHostEarnings);
  const wFn = useServerFn(getWallet);
  const { data: earnings = [] } = useQuery({ queryKey: ["host-earnings"], queryFn: () => eFn() });
  const { data: wallet } = useQuery({ queryKey: ["wallet-me"], queryFn: () => wFn() });

  const total = earnings.reduce((s, e) => s + Number(e.amount), 0);

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6">
      <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight">{t("host.earnings_title")}</h1>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-primary/50 bg-primary p-5">
          <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-primary-foreground/70">{t("host.wallet_balance")}</div>
          <div className="mt-2 font-display text-3xl font-extrabold text-primary-foreground">
            {Number(wallet?.balance ?? 0).toLocaleString()} {wallet?.currency ?? "CLP"}
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            <TrendingUp className="size-3" /> {t("host.cumulative_payouts")}
          </div>
          <div className="mt-2 font-display text-3xl font-extrabold">{total.toLocaleString()} CLP</div>
          <div className="mt-1 font-mono text-[10px] uppercase text-muted-foreground">{t("host.sessions_count", { count: earnings.length })}</div>
        </div>
      </div>

      <div className="mt-6 space-y-2">
        {earnings.length === 0 && (
          <p className="rounded-2xl border border-border bg-card p-6 text-center font-mono text-sm text-muted-foreground">
            {t("host.no_payouts")}
          </p>
        )}
        {earnings.map((e) => (
          <div key={e.id} className="flex items-center justify-between rounded-2xl border border-border bg-card p-3">
            <div>
              <div className="font-mono text-xs">{e.description}</div>
              <div className="font-mono text-[10px] uppercase text-muted-foreground">
                {new Date(e.created_at).toLocaleString()}
              </div>
            </div>
            <div className="font-display text-lg font-extrabold text-success">
              +{Number(e.amount).toLocaleString()} {e.currency}
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
