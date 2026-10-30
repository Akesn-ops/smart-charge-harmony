import { useTranslation } from "react-i18next";
import { PLUGS, PLUG_POWER, type Plug } from "@/lib/charger-checks";

/** Simple front view of each plug, so hosts recognise theirs instead of reading names. */
export function ConnectorIcon({ plug, className = "size-9" }: { plug: Plug; className?: string }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.6 } as const;
  const dot = (cx: number, cy: number, r = 1.6) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill="currentColor" />;
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      {plug === "type2" && <><path d="M5 9h22v5a11 11 0 0 1-22 0z" {...common} />{[dot(11, 13), dot(16, 13), dot(21, 13), dot(13, 18.5), dot(19, 18.5), dot(13, 10, 1), dot(19, 10, 1)]}</>}
      {plug === "ccs" && <><path d="M6 4h20v4a10 10 0 0 1-20 0z" {...common} />{[dot(11, 7), dot(16, 7), dot(21, 7), dot(13, 11.5, 1.3), dot(19, 11.5, 1.3)]}<rect x="7" y="19" width="18" height="10" rx="5" {...common} />{[dot(12, 24, 2.6), dot(20, 24, 2.6)]}</>}
      {plug === "chademo" && <><circle cx="16" cy="16" r="12" {...common} />{[dot(11, 16, 3), dot(21, 16, 3), dot(16, 9.5, 1.3), dot(16, 22.5, 1.3), dot(12, 22, 1), dot(20, 22, 1)]}</>}
      {(plug === "nacs" || plug === "tesla") && <><path d="M16 4c6.5 0 10 4.5 10 10.5S21.5 28 16 28 6 20.5 6 14.5 9.5 4 16 4z" {...common} />{[dot(12, 14, 2.3), dot(20, 14, 2.3), dot(16, 9, 1.2), dot(13, 21, 1.2), dot(19, 21, 1.2)]}</>}
      {plug === "schuko" && <><circle cx="16" cy="16" r="12" {...common} /><path d="M16 4v4M16 24v4" {...common} />{[dot(11, 16, 2), dot(21, 16, 2)]}</>}
    </svg>
  );
}

export function ConnectorPicker({ value, onChange, disabled }: { value: Plug; onChange: (plug: Plug) => void; disabled?: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-label={t("host.form.connector")}>
      {PLUGS.map((plug) => {
        const on = value === plug;
        return (
          <button key={plug} type="button" role="radio" aria-checked={on} disabled={disabled} onClick={() => onChange(plug)}
            className={`flex min-h-20 items-center gap-3 rounded-lg border-2 p-3 text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${on ? "border-primary bg-primary/10" : "border-border bg-background hover:border-primary/50"}`}>
            <ConnectorIcon plug={plug} />
            <span className="min-w-0">
              <span className="block text-sm font-semibold">{t(`plugs.name_${plug}`)}</span>
              <span className="block text-xs text-muted-foreground">{t(`plugs.${PLUG_POWER[plug].current}`)}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
