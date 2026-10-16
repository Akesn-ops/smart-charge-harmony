import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { AppHeader } from "@/components/AppHeader";
import { useState } from "react";
import { getAccountCountries, setCountryDemo, setCountryWallet } from "@/lib/countries.functions";
import type { CountryRecord } from "@/lib/country-schema";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { listAdminPaymentSessions } from "@/lib/payment-admin.functions";
import { useMyRoles } from "@/hooks/useMyRoles";
import { Switch } from "@/components/ui/switch";
import { formatUsd } from "@/lib/country";
import { APP_NAME } from "@/lib/brand";
import { friendlyError } from "@/lib/errors";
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
  return <><AppHeader role="host" /><main className="admin-screen mx-auto max-w-4xl space-y-8 px-4 py-8"><h1 className="font-display text-3xl font-bold">{t("host.dash_payments")}</h1>{!admin ? <p>{t("admin.not_admin")}</p> : <><section className="space-y-4"><h2 className="text-xl font-semibold">{t("pay_methods.m_wallet")}</h2>{countries.data?.map(c => <label key={c.code} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border py-4"><span>{c.names[i18n.language] ?? c.names.en}</span><Switch aria-label={`${c.names.en} ${t("pay_methods.m_wallet")}`} checked={c.wallet_enabled} disabled={change.isPending} onCheckedChange={enabled => change.mutate({ code: c.code, enabled })} /></label>)}{(change.error || countries.error) && <p role="alert" className="text-destructive">{friendlyError(change.error || countries.error, t)}</p>}</section><section className="space-y-4"><h2 className="text-xl font-semibold">{t("admin_demo.title")}</h2>{countries.data?.map(c => <DemoCountryRow key={c.code} country={c} />)}</section><section className="space-y-3"><h2 className="text-xl font-semibold">{t("host.dash_payments")}</h2>{sessions.error && <p role="alert" className="text-destructive">{friendlyError(sessions.error, t)}</p>}{sessions.data?.length === 0 && <p>{t("host.dash_no_payments")}</p>}{sessions.data?.map(s => <div key={s.id} className="admin-payment-row grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-b border-border py-4"><div className="min-w-0"><p>{s.chargers?.name}</p><p className="text-sm text-muted-foreground">{s.payment_method ? t(`pay_methods.m_${s.payment_method}`, { defaultValue: s.payment_method }) : t("pay_methods.direct")}</p></div><bdi className="font-display text-lg font-bold text-primary">{formatUsd(s.final_cost, s.currency)}</bdi></div>)}</section></>}</main></>;
}

function DemoCountryRow({ country }: { country: CountryRecord }) {
  const { t, i18n } = useTranslation();
  const saveFn = useServerFn(setCountryDemo);
  const qc = useQueryClient();
  const [threshold, setThreshold] = useState(String(country.demo_hide_threshold ?? 5));
  const hidden = country.demo_hidden ?? false;
  const save = useMutation({ mutationFn: (data: { code: string; hidden: boolean; threshold: number }) => saveFn({ data }), onSuccess: () => { void qc.invalidateQueries({ queryKey: ["admin-countries"] }); void qc.invalidateQueries({ queryKey: ["chargers", "public"] }); } });
  const value = Number(threshold);
  const valid = threshold.trim() !== "" && Number.isInteger(value) && value >= 0 && value <= 10000;
  const name = country.names[i18n.language] ?? country.names.en;
  return <div className="space-y-2 border-b border-border py-3">
    <label className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><span>{name} · {t("admin_demo.hide_now")}</span><Switch aria-label={`${country.names.en} ${t("admin_demo.hide_now")}`} checked={hidden} disabled={save.isPending} onCheckedChange={next => save.mutate({ code: country.code, hidden: next, threshold: valid ? value : country.demo_hide_threshold ?? 5 })} /></label>
    <form className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3" onSubmit={e => { e.preventDefault(); if (valid) save.mutate({ code: country.code, hidden, threshold: value }); }}>
      <label className="min-w-0 flex-1 text-sm text-muted-foreground">{t("admin_demo.threshold")}<Input type="number" inputMode="numeric" min={0} max={10000} step={1} value={threshold} onChange={e => setThreshold(e.target.value)} className="mt-1 w-28" /></label>
      <Button type="submit" variant="outline" disabled={!valid || save.isPending || value === (country.demo_hide_threshold ?? 5)}>{t("common.save")}</Button>
    </form>
    {save.isSuccess && <p role="status" className="text-sm text-muted-foreground">{t("admin_demo.saved")}</p>}
    {save.error && <p role="alert" className="text-sm text-destructive">{friendlyError(save.error, t)}</p>}
  </div>;
}
