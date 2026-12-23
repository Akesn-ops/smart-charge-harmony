import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CountrySettingsEditor } from "@/components/CountrySettingsEditor";
import { getAccountCountries, getMyAdminScope, listCurrencyRates, setCurrencyRate } from "@/lib/countries.functions";
import { visibleCountries } from "@/lib/admin-scope";
import { APP_NAME } from "@/lib/brand";
import { friendlyError } from "@/lib/errors";
import { formatDateTime } from "@/lib/format-date";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import { DemoCountryRow, WalletCountryRow } from "@/components/admin/DemoCountryRow";
import { MercadoPagoTestBench } from "@/components/admin/MercadoPagoTestBench";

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

export function AdminSettings() {
  const { t, i18n } = useTranslation();
  const listFn = useServerFn(listCurrencyRates);
  const rates = useQuery({ queryKey: ["admin-currency-rates"], queryFn: () => listFn() });
  const countriesFn = useServerFn(getAccountCountries);
  const scopeFn = useServerFn(getMyAdminScope);
  // A regional admin manages only their own countries; a global admin sees all.
  const countries = useQuery({ queryKey: ["admin-countries"], queryFn: async () => {
    const [rows, { countries: scope }] = await Promise.all([countriesFn(), scopeFn()]);
    const allowed = new Set(visibleCountries(scope, rows.map(r => r.code)));
    return rows.filter(r => allowed.has(r.code));
  } });
  const withRate = rates.data?.filter((r) => r.secondary) ?? [];
  return (
    <main className="admin-screen mx-auto w-full max-w-4xl flex-1 px-4 py-6 lg:py-10">
      <h1 className="font-display text-3xl font-bold">{t("admin_space.settings")}</h1>
      {countries.error && <p role="alert" className="mt-4 text-destructive">{friendlyError(countries.error, t)}</p>}
      <Accordion type="single" collapsible className="mt-6">
        {countries.data?.map(c => <AccordionItem key={c.code} value={c.code}>
          <AccordionTrigger className="min-h-16 text-start"><span className="flex min-w-0 items-center gap-3"><span className={`size-2 shrink-0 rounded-full ${c.is_open ? "bg-success" : "bg-no-power"}`} /><span>{c.names[i18n.language] ?? c.names.en}</span></span></AccordionTrigger>
          <AccordionContent><CountrySettingsEditor country={c} /><WalletCountryRow country={c} /></AccordionContent>
        </AccordionItem>)}
        {withRate.length > 0 && <AccordionItem value="rates"><AccordionTrigger className="text-start">{t("admin_settings.rate_title")}</AccordionTrigger><AccordionContent>{withRate.map(r => <RateRowEditor key={`${r.code}-${r.secondary?.ratePerPrimary}`} row={r} />)}</AccordionContent></AccordionItem>}
        <AccordionItem value="mp-test"><AccordionTrigger className="text-start">{t("mp.bench_title")}</AccordionTrigger><AccordionContent><MercadoPagoTestBench /></AccordionContent></AccordionItem>
        <AccordionItem value="demo"><AccordionTrigger className="text-start">{t("admin_demo.title")}</AccordionTrigger><AccordionContent><Accordion type="single" collapsible>{countries.data?.map(c => <AccordionItem key={c.code} value={c.code}><AccordionTrigger className="text-start">{c.names[i18n.language] ?? c.names.en}</AccordionTrigger><AccordionContent><DemoCountryRow country={c} /></AccordionContent></AccordionItem>)}</Accordion></AccordionContent></AccordionItem>
      </Accordion>
      {rates.error && <p role="alert" className="mt-4 text-destructive">{friendlyError(rates.error, t)}</p>}
    </main>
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
      {row.updatedAt && row.updatedBy && <p className="hidden text-sm text-muted-foreground lg:block">{t("admin_settings.rate_last", { when: formatDateTime(row.updatedAt), name: row.updatedBy })}</p>}
      {save.isSuccess && <p role="status" className="text-sm text-muted-foreground">{t("admin_settings.rate_saved")}</p>}
      {save.error && <p role="alert" className="text-sm text-destructive">{friendlyError(save.error, t)}</p>}
    </div>
  );
}
