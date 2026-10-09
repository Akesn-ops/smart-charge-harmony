import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Wallet } from "lucide-react";
import { getWallet } from "@/lib/sessions.functions";
import { useCountry } from "./CountryProvider";
import { formatUsd } from "@/lib/country";

export function WalletBadge() {
  const { settings } = useCountry();
  const { t, i18n } = useTranslation();
  const { data } = useQuery({
    queryKey: ["wallet-me"],
    queryFn: () => getWallet(),
    staleTime: 15_000,
  });
  const balance = Number(data?.balance ?? 0);
  return (
    <span className="hidden sm:inline-flex items-center gap-1.5 rounded-2xl border border-primary/25 bg-surface px-3 py-1.5 font-mono text-[10px] font-bold uppercase text-foreground shadow-[0_0_16px_-4px_rgba(92,189,185,0.15)]">
      <Wallet className="size-3.5 text-primary" />
      {settings?.walletEnabled ? formatUsd(balance, data?.currency) : t("wallet.coming_soon")}
    </span>
  );
}
