import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { AppHeader } from "@/components/AppHeader";
import { getAccountCountries, setCountryWallet } from "@/lib/countries.functions";
import { listAdminPaymentSessions } from "@/lib/payment-admin.functions";
import { useMyRoles } from "@/hooks/useMyRoles";
import { Switch } from "@/components/ui/switch";
import { formatUsd } from "@/lib/country";
import { APP_NAME } from "@/lib/brand";
export const Route = createFileRoute("/_authenticated/admin/payments")({
  head: () => ({ meta: [{ title: `Payments and wallet settings | ${APP_NAME}` }, { name: "description", content: "Admin country wallet controls and recorded charging payment methods." }, { property: "og:title", content: `Payments and wallet settings | ${APP_NAME}` }, { property: "og:description", content: "Review charging payments and country wallet availability." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: AdminPayments,
});
function AdminPayments() {
  const { t, i18n } = useTranslation();
  const { data: roles } = useMyRoles();
  const admin = roles?.includes("admin") ?? false;
  const countriesFn = useServerFn(getAccountCountries);
  const sessionsFn = useServerFn(listAdminPaymentSessions);
  const switchFn = useServerFn(setCountryWallet);
  const qc = useQueryClient();
  const countries = useQuery({ queryKey: ["admin-countries"], queryFn: () => countriesFn(), enabled: admin });
  const sessions = useQuery({ queryKey: ["admin-payment-sessions"], queryFn: () => sessionsFn(), enabled: admin });
  const change = useMutation({ mutationFn: (data: { code: string; enabled: boolean }) => switchFn({ data }), onSuccess: () => { void qc.invalidateQueries({ queryKey: ["admin-countries"] }); void qc.invalidateQueries({ queryKey: ["countries"] }); } });
  return <><AppHeader role="host" /><main className="mx-auto max-w-4xl space-y-8 px-4 py-8"><h1 className="font-display text-3xl font-bold">{t("host.dash_payments")}</h1>{!admin ? <p>{t("admin.not_admin")}</p> : <><section className="space-y-4"><h2 className="text-xl font-semibold">{t("pay_methods.m_wallet")}</h2>{countries.data?.map(c => <label key={c.code} className="flex items-center justify-between border-b border-border py-3"><span>{c.names[i18n.language] ?? c.names.en}</span><Switch aria-label={`${c.names.en} ${t("pay_methods.m_wallet")}`} checked={c.wallet_enabled} disabled={change.isPending} onCheckedChange={enabled => change.mutate({ code: c.code, enabled })} /></label>)}{(change.error || countries.error) && <p role="alert" className="text-destructive">{(change.error || countries.error)?.message}</p>}</section><section className="space-y-3"><h2 className="text-xl font-semibold">{t("host.dash_payments")}</h2>{sessions.error && <p role="alert" className="text-destructive">{sessions.error.message}</p>}{sessions.data?.length === 0 && <p>{t("host.dash_no_payments")}</p>}{sessions.data?.map(s => <div key={s.id} className="flex flex-wrap justify-between gap-3 border-b border-border py-3"><div><p>{s.chargers?.name}</p><p className="text-sm text-muted-foreground">{s.payment_method ? t(`pay_methods.m_${s.payment_method}`, { defaultValue: s.payment_method }) : t("pay_methods.direct")}</p></div><span>{formatUsd(s.final_cost, s.currency)}</span></div>)}</section></>}</main></>;
}
