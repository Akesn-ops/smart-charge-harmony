import { useTranslation } from "react-i18next";

/** Clear "Demo" marker for example chargers that cannot be booked. */
export function DemoTag({ className = "" }: { className?: string }) {
  const { t } = useTranslation();
  return <span className={`inline-flex items-center rounded-full border border-dashed border-current px-2 py-0.5 align-middle text-[10px] font-bold uppercase tracking-wide text-muted-foreground ${className}`}>{t("demo_charger.tag")}</span>;
}
