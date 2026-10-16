import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AppHeader } from "@/components/AppHeader";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CountrySettingsEditor } from "@/components/CountrySettingsEditor";
import { getAccountCountries, listCurrencyRates, setCurrencyRate } from "@/lib/countries.functions";
import { useMyRoles } from "@/hooks/useMyRoles";
import { APP_NAME } from "@/lib/brand";
import { friendlyError } from "@/lib/errors";
import { formatDateTime } from "@/lib/format-date";

export const Route = createFileRoute("/_authenticated/admin/settings")({
  head: () => ({
    meta: [
      { title: `Admin settings | ${APP_NAME}` },
      { name: "description", content: "Administrator settings such as each country's exchange rate." },
      { property: "og:title", content: `Admin settings | ${APP_NAME}` },
      { property: "og:description", content: "Administrator settings such as each country's exchange rate." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminSettings,
});

type RateRow = Awaited<ReturnType<typeof listCurrencyRates>>[number];

function AdminSettings() {
  const { t } = useTranslation();
  const { data: roles } = useMyRoles();
  const admin = roles?.includes("admin") ?? false;
  const listFn = useServerFn(listCurrencyRates);
  const rates = useQuery({ queryKey: ["admin-currency-rates"], queryFn: () => listFn(), enabled: admin });
  const countriesFn = useServerFn(getAccountCountries);
  const countries = useQuery({ queryKey: ["admin-countries"], queryFn: () => countriesFn(), enabled: admin });
  const withRate = rates.data?.filter((r) => r.secondary) ?? [];
  return (
    <>
      <AppHeader role="host" />
      <main className="admin-screen mx-auto max-w-4xl space-y-8 px-4 py-8">
        <h1 className="font-display text-3xl font-bold">{t("admin_settings.title")}</h1>
        {!admin ? (
          <p>{t("admin.not_admin")}</p>
        ) : (
          <section className="space-y-4">
            <h2 className="text-xl font-semibold">{t("admin_settings.rate_title")}</h2>
            <p className="text-sm text-muted-foreground">{t("admin_settings.rate_hint")}</p>
            {rates.error && <p role="alert" className="text-destructive">{friendlyError(rates.error, t)}</p>}
            {rates.data && withRate.length === 0 && <p className="text-sm text-muted-foreground">{t("admin_settings.rate_none")}</p>}
            {withRate.map((r) => <RateRowEditor key={r.code} row={r} />)}
          </section>
        )}
        {admin && (
          <section className="space-y-4">
            <h2 className="text-xl font-semibold">{t("admin_country.title")}</h2>
            <p className="text-sm text-muted-foreground">{t("admin_country.hint")}</p>
            {countries.error && <p role="alert" className="text-destructive">{friendlyError(countries.error, t)}</p>}
            {countries.data?.map((c) => <CountrySettingsEditor key={c.code} country={c} />)}
          </section>
        )}
      </main>
    </>
  );
}

function RateRowEditor({ row }: { row: RateRow }) {
  const { t, i18n } = useTranslation();
  const saveFn = useServerFn(setCurrencyRate);
  const qc = useQueryClient();
  const current = row.secondary?.ratePerPrimary ?? 0;
  const [value, setValue] = useState(String(current));
  const rate = Number(value);
  const valid = value.trim() !== "" && Number.isFinite(rate) && rate > 0 && rate <= 1e9;
  const save = useMutation({
    mutationFn: () => saveFn({ data: { code: row.code, ratePerPrimary: rate } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-currency-rates"] });
      void qc.invalidateQueries({ queryKey: ["countries"] });
      void qc.invalidateQueries({ queryKey: ["admin-countries"] });
    },
  });
  const name = row.names[i18n.language] ?? row.names.en ?? row.code;
  const id = `rate-${row.code}`;
  return (
    <div className="space-y-2 border-b border-border py-3">
      <form className="admin-rate-form grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-end gap-3 sm:flex" onSubmit={(e) => { e.preventDefault(); if (valid) save.mutate(); }}>
        <label htmlFor={id} className="col-span-2 min-w-0 flex-1 text-sm">
          <span className="font-medium">{name}</span>
          <span className="block text-muted-foreground" dir="ltr">1 {row.currency} = ? {row.secondary?.code}</span>
        </label>
        <Input id={id} type="number" inputMode="decimal" min={0} step="any" value={value} onChange={(e) => setValue(e.target.value)} className="w-full min-w-0 sm:w-40" dir="ltr" />
        <Button type="submit" variant="outline" disabled={!valid || save.isPending || rate === current}>{t("common.save")}</Button>
      </form>
      <p className="text-sm text-muted-foreground">
        {row.updatedAt
          ? t("admin_settings.rate_last", { when: formatDateTime(row.updatedAt), name: row.updatedBy ?? t("admin_settings.rate_unknown_admin") })
          : t("admin_settings.rate_never")}
      </p>
      {save.isSuccess && <p role="status" className="text-sm text-muted-foreground">{t("admin_settings.rate_saved")}</p>}
      {save.error && <p role="alert" className="text-sm text-destructive">{friendlyError(save.error, t)}</p>}
    </div>
  );
}
