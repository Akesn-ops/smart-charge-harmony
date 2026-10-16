import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { getWallet, listWalletTransactions } from "@/lib/sessions.functions";
import { requestTopUp, listMyTopUps } from "@/lib/topups.functions";
import { EmptyState } from "@/components/EmptyState";
import { Wallet, ArrowLeftRight } from "lucide-react";
import { useCountry } from "@/components/CountryProvider";
import { CURRENCY, DEFAULT_TOP_UP, MIN_TOP_UP, formatLbp, formatUsd } from "@/lib/country";
import { formatDateTime } from "@/lib/format-date";
import { APP_NAME } from "@/lib/brand";
import { friendlyError } from "@/lib/errors";
import { WalletComingSoon } from "@/components/WalletComingSoon";

export const Route = createFileRoute("/_authenticated/app/wallet")({
  head: () => ({
    meta: [
      { title: `My wallet | ${APP_NAME}` },
      { name: "description", content: "Check your balance and currency, review movements and request top-ups to pay for charging sessions in your country." },
      { property: "og:title", content: `My wallet | ${APP_NAME}` },
      { property: "og:description", content: "Check your balance and currency, review movements and request top-ups to pay for charging sessions in your country." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WalletPage,
});

function WalletPage() {
  const { t } = useTranslation();
  const { settings } = useCountry();
  if (!settings?.walletEnabled) {
    return (
      <main className="mx-auto w-full max-w-2xl px-4 py-6">
        <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight">{t("wallet.title")}</h1>
        <WalletComingSoon role="driver" />
      </main>
    );
  }
  return <WalletEnabled />;
}

function WalletEnabled() {
  const { t } = useTranslation();
  const [amount, setAmount] = useState<number | "">(DEFAULT_TOP_UP);

  const walletFn = useServerFn(getWallet);
  const txFn = useServerFn(listWalletTransactions);
  const topUpFn = useServerFn(requestTopUp);
  const listTopUpFn = useServerFn(listMyTopUps);

  const { data: wallet, refetch: refetchWallet } = useQuery({ queryKey: ["wallet-me"], queryFn: () => walletFn() });
  const { data: txs = [] } = useQuery({ queryKey: ["wallet-transactions"], queryFn: () => txFn() });
  const { data: topUps = [], refetch: refetchTopUps } = useQuery({ queryKey: ["top-ups"], queryFn: () => listTopUpFn() });

  const request = useMutation({
    mutationFn: () => topUpFn({ data: { amount: Number(amount), currency: CURRENCY } }),
    onSuccess: () => {
      toast.success(t("wallet.top_up_requested"));
      void refetchTopUps();
      setAmount(DEFAULT_TOP_UP);
    },
    onError: (err) => toast.error(friendlyError(err, t)),
  });

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6">
      <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight">{t("wallet.title")}</h1>

      <div className="mt-6 rounded-2xl border border-primary/50 bg-primary p-5">
        <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-primary-foreground/70">{t("wallet.balance")}</div>
        <div className="mt-2 font-display text-3xl font-extrabold text-primary-foreground">
          {formatUsd(wallet?.balance ?? 0, wallet?.currency)}
        </div>
        <div className="mt-1 font-mono text-[11px] text-primary-foreground/70">{formatLbp(wallet?.balance ?? 0)}</div>
      </div>

      <div className="mt-6 rounded-2xl border border-border bg-card p-6">
        <h2 className="font-display text-lg font-extrabold uppercase">{t("wallet.request_top_up")}</h2>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <input
            aria-label={t("wallet.request_top_up")}
            type="number"
            min={MIN_TOP_UP}
            max={5000}
            step={0.01}
            value={amount}
            onChange={(e) => setAmount(e.target.value === "" ? "" : Number(e.target.value))}
            className="w-40 rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary"
          />
          <span className="font-mono text-sm text-muted-foreground">{CURRENCY}</span>
          <button
            onClick={() => request.mutate()}
            disabled={request.isPending || amount === "" || Number(amount) < MIN_TOP_UP || Number(amount) > 5000}
            className="rounded-2xl bg-primary px-4 py-2 font-display font-extrabold uppercase text-primary-foreground disabled:opacity-50 hover:bg-primary/90 transition-colors"
          >
            {request.isPending ? t("wallet.requesting") : t("wallet.request")}
          </button>
        </div>
        <p className="mt-2 font-mono text-[10px] uppercase text-muted-foreground">{t("wallet.top_up_note")}</p>
      </div>

      <div className="mt-6 space-y-2">
        <h2 className="font-display text-lg font-extrabold uppercase">{t("wallet.transactions")}</h2>
        {txs.length === 0 && (
          <EmptyState
            icon={<ArrowLeftRight className="size-5" strokeWidth={2.5} />}
            title={t("empty.no_transactions_title")}
            description={t("empty.no_transactions_desc")}
          />
        )}
        {txs.map((tx) => (
          <div key={tx.id} className="flex items-center justify-between rounded-2xl border border-border bg-card p-3">
            <div>
              <div className="font-mono text-xs">{tx.description}</div>
              <div className="font-mono text-[10px] uppercase text-muted-foreground">{formatDateTime(tx.created_at)}</div>
            </div>
            <div className={`font-display text-lg font-extrabold ${tx.amount > 0 ? "text-success" : "text-destructive"}`}>
              {tx.amount > 0 ? "+" : ""}{formatUsd(tx.amount, tx.currency)}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 space-y-2">
        <h2 className="font-display text-lg font-extrabold uppercase">{t("wallet.top_up_requests")}</h2>
        {topUps.length === 0 && (
          <EmptyState
            icon={<Wallet className="size-5" strokeWidth={2.5} />}
            title={t("empty.no_top_ups_title")}
            description={t("empty.no_top_ups_desc")}
          />
        )}
        {topUps.map((r) => (
          <div key={r.id} className="flex items-center justify-between rounded-2xl border border-border bg-card p-3">
            <div>
              <div className="font-mono text-xs">{formatUsd(r.amount, r.currency)}</div>
              <div className="font-mono text-[10px] uppercase text-muted-foreground">{formatDateTime(r.created_at)}</div>
            </div>
            <span className={`rounded-lg border px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${r.status === "approved" ? "border-success/50 bg-success/15 text-success" : "border-warning/50 bg-warning/15 text-warning"}`}>
              {r.status}
            </span>
          </div>
        ))}
      </div>
    </main>
  );
}
