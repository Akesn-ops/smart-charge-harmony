import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { setCountryDemo, setCountryWallet } from "@/lib/countries.functions";
import type { CountryRecord } from "@/lib/country-schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { friendlyError } from "@/lib/errors";

export function DemoCountryRow({ country }: { country: CountryRecord }) {
  const { t } = useTranslation();
  const saveFn = useServerFn(setCountryDemo);
  const qc = useQueryClient();
  const [threshold, setThreshold] = useState(String(country.demo_hide_threshold ?? 5));
  const hidden = country.demo_hidden ?? false;
  const save = useMutation({ mutationFn: (data: { code: string; hidden: boolean; threshold: number }) => saveFn({ data }), onSuccess: () => { for (const key of ["admin-countries", "countries", "chargers"]) void qc.invalidateQueries({ queryKey: [key] }); } });
  const value = Number(threshold);
  const valid = threshold.trim() !== "" && Number.isInteger(value) && value >= 0 && value <= 10000;
  return <div className="space-y-3 py-3"><label className="flex min-h-12 items-center justify-between gap-3 text-sm"><span>{t("admin_demo.hide_now")}</span><Switch aria-label={t("admin_demo.hide_now")} checked={hidden} disabled={save.isPending} onCheckedChange={next => save.mutate({ code: country.code, hidden: next, threshold: valid ? value : country.demo_hide_threshold ?? 5 })} /></label><form className="admin-rate-form grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3" onSubmit={e => { e.preventDefault(); if (valid) save.mutate({ code: country.code, hidden, threshold: value }); }}><label className="text-sm">{t("admin_demo.threshold")}<Input type="number" inputMode="numeric" min={0} max={10000} step={1} value={threshold} onChange={e => setThreshold(e.target.value)} className="mt-2" /></label><Button type="submit" variant="outline" disabled={!valid || save.isPending || value === (country.demo_hide_threshold ?? 5)}>{t("common.save")}</Button></form>{save.error && <p role="alert" className="text-sm text-destructive">{friendlyError(save.error, t)}</p>}</div>;
}

export function WalletCountryRow({ country }: { country: CountryRecord }) {
  const { t } = useTranslation();
  const fn = useServerFn(setCountryWallet);
  const qc = useQueryClient();
  const save = useMutation({ mutationFn: (enabled: boolean) => fn({ data: { code: country.code, enabled } }), onSuccess: () => { void qc.invalidateQueries({ queryKey: ["admin-countries"] }); void qc.invalidateQueries({ queryKey: ["countries"] }); } });
  return <div><label className="flex min-h-12 items-center justify-between gap-3 text-sm"><span>{t("pay_methods.m_wallet")}</span><Switch aria-label={`${country.names.en} ${t("pay_methods.m_wallet")}`} checked={country.wallet_enabled} disabled={save.isPending} onCheckedChange={enabled => save.mutate(enabled)} /></label>{save.error && <p role="alert" className="text-sm text-destructive">{friendlyError(save.error, t)}</p>}</div>;
}