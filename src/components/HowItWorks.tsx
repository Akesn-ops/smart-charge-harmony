import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react";

const KEY = "chargelink.how-it-works.dismissed";

export function HowItWorks({ role }: { role: "driver" | "host" }) {
  const { t } = useTranslation();
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    setHidden(localStorage.getItem(`${KEY}.${role}`) === "1");
  }, [role]);

  if (hidden) return null;

  const steps =
    role === "driver"
      ? [t("how.driver_1"), t("how.driver_2"), t("how.driver_3")]
      : [t("how.host_1"), t("how.host_2"), t("how.host_3")];

  return (
    <div className="relative rounded-2xl border border-border bg-card/60 p-4">
      <button
        onClick={() => {
          localStorage.setItem(`${KEY}.${role}`, "1");
          setHidden(true);
        }}
        aria-label={t("how.dismiss")}
        className="absolute end-1 top-1 grid size-11 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-surface hover:text-foreground"
      >
        <X className="size-3.5" strokeWidth={3} />
      </button>
      <div className="pe-10 font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{t("how.title")}</div>
      <ol className="mt-3 grid gap-2 sm:grid-cols-3">
        {steps.map((s, i) => (
          <li key={i} className="flex items-start gap-2 rounded-xl border border-border bg-background p-3">
            <span className="grid size-5 shrink-0 place-items-center rounded-lg bg-primary font-mono text-[10px] font-bold text-primary-foreground">
              {i + 1}
            </span>
            <span className="text-xs leading-snug text-foreground/90">{s}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
