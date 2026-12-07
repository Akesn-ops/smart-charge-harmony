import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { updateCountrySettings, CountrySettingsInput } from "@/lib/countries.functions";
import type { CountryRecord } from "@/lib/country-schema";
import { friendlyError } from "@/lib/errors";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";

const LANGS = ["en", "fr", "ar", "es"] as const;
type Lang = (typeof LANGS)[number];
const nums = (s: string) => s.split(",").map((v) => Number(v.trim()));

/** Admin form to prepare and open one country. Wallet, demo hiding, cities and prices are edited elsewhere. */
export function CountrySettingsEditor({ country }: { country: CountryRecord & { time_zone?: string } }) {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const saveFn = useServerFn(updateCountrySettings);
  const [names, setNames] = useState<Record<string, string>>({ ...country.names });
  const [languages, setLanguages] = useState<Lang[]>([...country.languages]);
  const [defaultLanguage, setDefaultLanguage] = useState<Lang>(country.default_language);
  const [currency, setCurrency] = useState(country.currency);
  const [secCode, setSecCode] = useState(country.secondary_currency?.code ?? "");
  const [secRate, setSecRate] = useState(country.secondary_currency ? String(country.secondary_currency.ratePerPrimary) : "");
  const [timeZone, setTimeZone] = useState(country.time_zone ?? "");
  const [whatsapp, setWhatsapp] = useState(country.support_whatsapp);
  const [email, setEmail] = useState(country.support_email ?? "");
  const [methods, setMethods] = useState(country.payment_methods.join(", "));
  const [center, setCenter] = useState(country.map_center.join(", "));
  const [zoom, setZoom] = useState(String(country.map_zoom));
  const [bbox, setBbox] = useState(country.search_bbox.join(", "));
  const [fee, setFee] = useState(String(Math.round(country.platform_fee_rate * 10000) / 100));
  const [threshold, setThreshold] = useState(String(country.demo_hide_threshold ?? 0));
  const [isOpen, setIsOpen] = useState(country.is_open);
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async () => {
      const opening = isOpen && !country.is_open;
      if (opening && !window.confirm(t("admin_country.confirm_open"))) throw new Error("cancelled");
      const parsed = CountrySettingsInput.safeParse({
        code: country.code,
        names: Object.fromEntries(languages.concat("en").map((l) => [l, (names[l] ?? "").trim()]).filter(([, v]) => v)),
        languages,
        default_language: defaultLanguage,
        currency: currency.trim().toUpperCase(),
        secondary_currency: secCode.trim() ? { code: secCode.trim().toUpperCase(), ratePerPrimary: Number(secRate) } : null,
        time_zone: timeZone.trim(),
        support_whatsapp: whatsapp.trim(),
        // Sent only once the column exists (SUP-01 SQL), so saving keeps working before it.
        ...(country.support_email !== undefined ? { support_email: email.trim() } : {}),
        payment_methods: methods.split(",").map((m) => m.trim()).filter(Boolean),
        map_center: nums(center),
        map_zoom: Number(zoom),
        search_bbox: nums(bbox),
        platform_fee_rate: Math.round(Number(fee) * 100) / 10000,
        demo_hide_threshold: Number(threshold),
        is_open: isOpen,
        confirm_open: opening,
      });
      if (!parsed.success) throw new Error(t("admin_country.invalid", { field: parsed.error.issues[0]?.path.join(".") || parsed.error.issues[0]?.message }));
      return saveFn({ data: parsed.data });
    },
    onMutate: () => setError(null),
    onError: (e) => { if ((e as Error).message !== "cancelled") setError(friendlyError(e, t)); setIsOpen(country.is_open); },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["countries"] });
      void qc.invalidateQueries({ queryKey: ["admin-countries"] });
      void qc.invalidateQueries({ queryKey: ["admin-currency-rates"] });
    },
  });

  const toggleLang = (l: Lang) => setLanguages((cur) => (cur.includes(l) ? cur.filter((x) => x !== l) : [...cur, l]));
  const title = country.names[i18n.language] ?? country.names.en ?? country.code;
  const field = (id: string, label: string, value: string, set: (v: string) => void, dir?: "ltr") => (
    <label htmlFor={`${country.code}-${id}`} className="block space-y-1 text-sm">
      <span className="font-medium">{label}</span>
      <Input id={`${country.code}-${id}`} value={value} onChange={(e) => set(e.target.value)} dir={dir} />
    </label>
  );

  return (
    <form className="space-y-4 border-b border-border py-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <label className="flex min-h-12 items-center gap-3 text-sm font-medium"><input type="checkbox" checked={isOpen} onChange={(e) => setIsOpen(e.target.checked)} />{t("admin_country.is_open")}</label>
      <div className="grid gap-3 lg:grid-cols-2">
        {field("wa", t("admin_country.whatsapp"), whatsapp, setWhatsapp, "ltr")}
        {country.support_email !== undefined && field("email", t("admin_country.support_email"), email, setEmail, "ltr")}
        {field("methods", t("admin_country.payment_methods"), methods, setMethods)}
      </div>
      <Accordion type="single" collapsible><AccordionItem value="advanced" className="border-0"><AccordionTrigger className="text-start">{t("admin_space.advanced")}</AccordionTrigger><AccordionContent className="space-y-4">
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="sr-only">{t("admin_country.names")}</legend>
        {LANGS.map((l) => field(`name-${l}`, `${t("admin_country.name")} (${l})`, names[l] ?? "", (v) => setNames((n) => ({ ...n, [l]: v }))))}
      </fieldset>
      <fieldset className="flex flex-wrap items-center gap-4 text-sm">
        <legend className="font-medium">{t("admin_country.languages")}</legend>
        {LANGS.map((l) => (
          <label key={l} className="flex items-center gap-1"><input type="checkbox" checked={languages.includes(l)} onChange={() => toggleLang(l)} />{l}</label>
        ))}
        <label className="flex items-center gap-1">{t("admin_country.default_language")}
          <select value={defaultLanguage} onChange={(e) => setDefaultLanguage(e.target.value as Lang)} className="rounded-md border border-input bg-background px-2 py-1">
            {languages.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </label>
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-2">
        {field("currency", t("admin_country.currency"), currency, setCurrency, "ltr")}
        {field("sec-code", t("admin_country.secondary_currency"), secCode, setSecCode, "ltr")}
        {field("sec-rate", t("admin_country.secondary_rate"), secRate, setSecRate, "ltr")}
        {field("tz", t("admin_country.time_zone"), timeZone, setTimeZone, "ltr")}
        {field("center", t("admin_country.map_center"), center, setCenter, "ltr")}
        {field("zoom", t("admin_country.map_zoom"), zoom, setZoom, "ltr")}
        {field("bbox", t("admin_country.search_box"), bbox, setBbox, "ltr")}
        {field("fee", t("admin_country.fee_percent"), fee, setFee, "ltr")}
        {field("threshold", t("admin_country.demo_threshold"), threshold, setThreshold, "ltr")}
      </div>
      </AccordionContent></AccordionItem></Accordion>
      <Button type="submit" variant="outline" disabled={save.isPending}>{t("common.save")}</Button>
      {save.isSuccess && <p role="status" className="text-sm text-muted-foreground">{t("admin_country.saved")}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </form>
  );
}
