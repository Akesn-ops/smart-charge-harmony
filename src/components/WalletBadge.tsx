import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Wallet } from "lucide-react";
import { getWallet } from "@/lib/sessions.functions";

export function WalletBadge() {
  const { i18n } = useTranslation();
  const { data } = useQuery({
    queryKey: ["wallet-me"],
    queryFn: () => getWallet(),
    staleTime: 15_000,
  });
  const balance = Number(data?.balance ?? 0);
  const currency = data?.currency ?? "CLP";
  return (
    <span className="brut hidden sm:inline-flex items-center gap-1.5 rounded-2xl bg-background px-3 py-1.5 font-mono text-[10px] font-bold uppercase text-ink">
      <Wallet className="size-3.5" />
      {balance.toLocaleString(i18n.language)} {currency}
    </span>
  );
}
