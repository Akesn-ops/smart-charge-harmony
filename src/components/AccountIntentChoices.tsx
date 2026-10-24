import { Car, PlugZap, ArrowLeftRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { type AccountIntent } from "@/lib/account-intent";

export function AccountIntentChoices({ value, disabled, onChoose }: {
  value?: AccountIntent | null; disabled?: boolean; onChoose: (intent: AccountIntent) => void;
}) {
  const { t } = useTranslation();
  return <div className="grid gap-3">
    {([{ intent: "driver", icon: Car }, { intent: "host", icon: PlugZap }, { intent: "both", icon: ArrowLeftRight }] as const).map(({ intent, icon: Icon }) =>
      <Button key={intent} variant={value === intent ? "default" : "outline"} disabled={disabled}
        aria-pressed={value === intent} onClick={() => onChoose(intent)}
        className="h-auto min-h-20 w-full justify-start gap-4 whitespace-normal px-5 py-4 text-start font-sans text-base font-medium">
        <Icon className="size-6 shrink-0" />{t(`account_modes.${intent}`)}
      </Button>)}
  </div>;
}