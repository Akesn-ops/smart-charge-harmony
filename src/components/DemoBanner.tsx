import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Info, X } from "lucide-react";
import { DEMO_MODE } from "@/lib/demo-network";

const KEY = "chargelink.demo-banner.dismissed";

export function DemoBanner() {
  const { t } = useTranslation();
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    if (!DEMO_MODE) return;
    setHidden(localStorage.getItem(KEY) === "1");
  }, []);

  if (!DEMO_MODE || hidden) return null;

  return (
    <div className="border-b border-primary/25 bg-primary/10">
      <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-1">
        <Info className="size-3.5 shrink-0 text-primary" strokeWidth={2.5} />
        <p className="min-w-0 flex-1 truncate text-xs text-foreground/90">
          <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-primary">{t("demo.label")}</span>{" "}
          {t("demo.notice")}
        </p>
        <button
          onClick={() => {
            localStorage.setItem(KEY, "1");
            setHidden(true);
          }}
          aria-label={t("demo.dismiss")}
          className="-my-2 grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-surface hover:text-foreground"
        >
          <X className="size-3.5" strokeWidth={3} />
        </button>
      </div>
    </div>
  );
}
