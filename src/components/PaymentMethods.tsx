// TEMPORARY (pilot): accepted payment methods display + editor. Remove with the in-app wallet.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { Banknote } from "lucide-react";
import { getChargerPaymentMethods, setChargerPaymentMethods } from "@/lib/payment-methods.functions";
import { useCountry } from "./CountryProvider";
import { friendlyError } from "@/lib/errors";

export function AcceptedPaymentMethods({ chargerId, compact = false, hideTitle = false }: { chargerId: string; compact?: boolean; hideTitle?: boolean }) {
  const { t } = useTranslation();
  const fn = useServerFn(getChargerPaymentMethods);
  const { data } = useQuery({ queryKey: ["pay-methods", chargerId], queryFn: () => fn({ data: { chargerId } }) });
  if (!data) return null;
  return (
    <div className={compact ? "min-w-0" : "rounded-2xl border border-border bg-surface p-4"}>
      {!hideTitle && <div className={compact ? "flex items-center gap-2 text-xs font-semibold text-muted-foreground" : "flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground"}>
        <Banknote className="size-3.5" /> {t("pay_methods.accepts_title")}
      </div>}
      {data.methods.length === 0 ? (
        <p className={`${hideTitle ? "" : "mt-2 "}text-sm text-muted-foreground`}>{t("pay_methods.none_set")}</p>
      ) : (
        <div className={`${hideTitle ? "" : "mt-2 "}flex flex-wrap gap-2`}>
          {data.methods.map((m) => (
            <span key={m} className={compact ? "inline-flex min-h-9 max-w-full items-center rounded-md border border-border bg-secondary px-3 py-2 text-sm font-medium text-secondary-foreground break-words" : "rounded-lg border border-primary/40 bg-primary/10 px-2.5 py-1 text-sm font-semibold"}>{t(`pay_methods.m_${m}`)}</span>
          ))}
        </div>
      )}
    </div>
  );
}

export function PaymentMethodsChoices({ methods, allowed, onChange, disabled = false }: { methods: string[]; allowed: string[]; onChange: (methods: string[]) => void; disabled?: boolean }) {
  const { t } = useTranslation();
  return <fieldset className="space-y-3 border-t border-border pt-4"><legend className="text-sm font-semibold">{t("pay_methods.edit_title")}</legend><div className="flex flex-wrap gap-3">{allowed.map(m => <label key={m} className="inline-flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-5" checked={methods.includes(m)} disabled={disabled} onChange={() => onChange(methods.includes(m) ? methods.filter(x => x !== m) : [...methods, m])} />{t(`pay_methods.m_${m}`, { defaultValue: m })}</label>)}</div></fieldset>;
}

export function PaymentMethodsEditor({ chargerId }: { chargerId: string }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const getFn = useServerFn(getChargerPaymentMethods);
  const setFn = useServerFn(setChargerPaymentMethods);
  const { data, error } = useQuery({ queryKey: ["pay-methods", chargerId], queryFn: () => getFn({ data: { chargerId } }) });
  const save = useMutation({ mutationFn: (methods: string[]) => setFn({ data: { chargerId, methods } }), onSuccess: r => { qc.setQueryData(["pay-methods", chargerId], r); void qc.invalidateQueries({ queryKey: ["host-setup"] }); } });
  return <div><PaymentMethodsChoices methods={data?.methods ?? []} allowed={data?.allowed ?? []} onChange={methods => save.mutate(methods)} disabled={!data || save.isPending} />{(save.error || error) && <p role="alert" className="text-sm text-destructive">{friendlyError(save.error || error, t)}</p>}</div>;
}
