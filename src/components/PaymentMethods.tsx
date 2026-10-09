// TEMPORARY (pilot): accepted payment methods display + editor. Remove with the in-app wallet.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { Banknote } from "lucide-react";
import { getChargerPaymentMethods, getMyPaymentMethods, setMyPaymentMethods } from "@/lib/payment-methods.functions";
import { useCountry } from "./CountryProvider";

export function AcceptedPaymentMethods({ chargerId }: { chargerId: string }) {
  const { t } = useTranslation();
  const fn = useServerFn(getChargerPaymentMethods);
  const { data } = useQuery({ queryKey: ["pay-methods", chargerId], queryFn: () => fn({ data: { chargerId } }) });
  if (!data) return null;
  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
        <Banknote className="size-3.5" /> {t("pay_methods.accepts_title")}
      </div>
      {data.methods.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">{t("pay_methods.none_set")}</p>
      ) : (
        <div className="mt-2 flex flex-wrap gap-2">
          {data.methods.map((m) => (
            <span key={m} className="rounded-lg border border-primary/40 bg-primary/10 px-2.5 py-1 text-sm font-semibold">{t(`pay_methods.m_${m}`)}</span>
          ))}
        </div>
      )}
    </div>
  );
}

export function PaymentMethodsEditor() {
  const { settings } = useCountry();
  const { t } = useTranslation();
  const qc = useQueryClient();
  const getFn = useServerFn(getMyPaymentMethods);
  const setFn = useServerFn(setMyPaymentMethods);
  const { data } = useQuery({ queryKey: ["my-pay-methods"], queryFn: () => getFn() });
  const save = useMutation({
    mutationFn: (methods: string[]) => setFn({ data: { methods } }),
    onSuccess: (r) => qc.setQueryData(["my-pay-methods"], r),
  });
  const selected = data?.methods ?? [];
  const toggle = (m: string) => save.mutate(selected.includes(m) ? selected.filter((x) => x !== m) : [...selected, m]);
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{t("pay_methods.edit_title")}</div>
      <p className="mt-1 text-xs text-muted-foreground">{t("pay_methods.edit_hint")}</p>
      <div className="mt-3 flex flex-wrap gap-3">
        {(settings?.paymentMethods ?? []).map((m) => (
          <label key={m} className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-sm">
            <input type="checkbox" checked={selected.includes(m)} disabled={!data || save.isPending} onChange={() => toggle(m)} className="accent-primary" />
            {t(`pay_methods.m_${m}`)}
          </label>
        ))}
      </div>
      {save.error && <p className="mt-2 font-mono text-xs text-destructive">{(save.error as Error).message}</p>}
    </div>
  );
}
