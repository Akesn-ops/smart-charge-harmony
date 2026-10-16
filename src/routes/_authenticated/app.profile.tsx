import { createFileRoute, Link } from "@tanstack/react-router";
import { APP_LANGUAGES, NATIVE_NAMES, type AppLang } from "@/lib/languages";
import { Route as RouteIcon } from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { getProfile, updateProfile } from "@/lib/profiles.functions";
import { useCountry } from "@/components/CountryProvider";
import type { Database } from "@/integrations/supabase/types";
import { useThemePreference } from "@/components/ThemeProvider";
import { Button } from "@/components/ui/button";
import { Monitor, Sun, Moon } from "lucide-react";
import { APP_NAME, appName } from "@/lib/brand";
import { friendlyError } from "@/lib/errors";
import { ShareLink, inviteUrl, useMyReferralCode } from "@/components/ShareLink";
import { YourDataSection } from "@/components/YourDataSection";

type ConnectorType = Database["public"]["Enums"]["connector_type"];

export const Route = createFileRoute("/_authenticated/app/profile")({
  head: () => ({
    meta: [
      { title: `My profile and vehicle | ${APP_NAME}` },
      { name: "description", content: "Set up your electric vehicle and preferences to get better charging recommendations in your country." },
      { property: "og:title", content: `My profile and vehicle | ${APP_NAME}` },
      { property: "og:description", content: "Set up your electric vehicle and preferences to get better charging recommendations in your country." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { t, i18n } = useTranslation();
  const { settings } = useCountry();
  const { preference, setPreference } = useThemePreference();
  const appearance = i18n.language.startsWith("ar") ? { title: "المظهر", automatic: "تلقائي", light: "فاتح", dark: "داكن" } : i18n.language.startsWith("fr") ? { title: "Apparence", automatic: "Automatique", light: "Clair", dark: "Sombre" } : i18n.language.startsWith("es") ? { title: "Apariencia", automatic: "Automático", light: "Claro", dark: "Oscuro" } : { title: "Appearance", automatic: "Automatic", light: "Light", dark: "Dark" };
  const getFn = useServerFn(getProfile);
  const updateFn = useServerFn(updateProfile);
  const { data: profile, refetch } = useQuery({ queryKey: ["profile"], queryFn: () => getFn() });
  const shareCode = useMyReferralCode();

  const [fullName, setFullName] = useState("");
  const [lang, setLang] = useState<AppLang>("ar");
  const [vehicleMake, setVehicleMake] = useState("");
  const [vehicleModel, setVehicleModel] = useState("");
  const [battery, setBattery] = useState<number | "">("");
  const [connector, setConnector] = useState<ConnectorType>("type2");

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name ?? "");
    setLang(APP_LANGUAGES.find(l => l === profile.preferred_language) ?? "ar");
    setVehicleMake(profile.vehicle_make ?? "");
    setVehicleModel(profile.vehicle_model ?? "");
    setBattery(profile.vehicle_battery_kwh ?? "");
    setConnector(profile.vehicle_connector ?? "type2");
  }, [profile]);

  const save = useMutation({
    mutationFn: () =>
      updateFn({
        data: {
          full_name: fullName,
          preferred_language: lang,
          vehicle_make: vehicleMake,
          vehicle_model: vehicleModel,
          vehicle_battery_kwh: battery === "" ? undefined : Number(battery),
          vehicle_connector: connector,
        },
      }),
    onSuccess: () => {
      toast.success(t("profile.saved"));
      void refetch();
      void i18n.changeLanguage(lang);
    },
    onError: (err) => toast.error(friendlyError(err, t)),
  });

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6">
      <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight">{t("profile.title")}</h1>
      <div className="mt-6 rounded-2xl border border-border bg-card p-6 space-y-4">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{appearance.title}</legend>
          <div className="grid grid-cols-3 gap-2">
            {(["automatic", "light", "dark"] as const).map((value) => {
              const Icon = value === "automatic" ? Monitor : value === "light" ? Sun : Moon;
              return <Button key={value} type="button" variant={preference === value ? "default" : "outline"} aria-pressed={preference === value} onClick={() => setPreference(value)} className="h-auto min-h-11 flex-col gap-1 px-1 py-2 text-xs sm:flex-row"><Icon />{appearance[value]}</Button>;
            })}
          </div>
        </fieldset>
        <Field label={t("profile.full_name")}>
          <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("profile.country")}>
            <div className="w-full rounded-xl border border-border bg-muted px-3 py-2 font-mono text-sm text-muted-foreground">
              {settings?.names[i18n.language] ?? settings?.name}
            </div>
          </Field>
          <Field label={t("profile.language")}>
            <select value={lang} onChange={(e) => setLang(e.target.value as AppLang)} className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary">
              {settings?.languages.map(l => <option key={l} value={l}>{NATIVE_NAMES[l]}</option>)}
            </select>
          </Field>
        </div>

        <div className="mt-2 rounded-2xl border border-border bg-background p-4">
          <h2 className="font-display text-lg font-extrabold uppercase">{t("profile.vehicle_title")}</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <Field label={t("profile.vehicle_make")}>
              <input value={vehicleMake} onChange={(e) => setVehicleMake(e.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" />
            </Field>
            <Field label={t("profile.vehicle_model")}>
              <input value={vehicleModel} onChange={(e) => setVehicleModel(e.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" />
            </Field>
            <Field label={t("profile.battery_kwh")}>
              <input type="number" min={1} value={battery} onChange={(e) => setBattery(e.target.value === "" ? "" : Number(e.target.value))} className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" />
            </Field>
            <Field label={t("profile.connector")}>
              <select value={connector} onChange={(e) => setConnector(e.target.value as ConnectorType)} className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary">
                {(["type2", "ccs", "chademo", "nacs", "tesla", "schuko"] as ConnectorType[]).map((c) => (
                  <option key={c} value={c}>{c.toUpperCase()}</option>
                ))}
              </select>
            </Field>
          </div>
        </div>

        <Link
          to="/app/trip"
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-primary bg-background py-3 font-display font-extrabold uppercase text-primary hover:bg-primary/10 transition-colors"
        >
          <RouteIcon className="size-4" /> {t("nav.trip")}
        </Link>

        <Button
          onClick={() => save.mutate()}
          disabled={save.isPending}
          className="w-full rounded-2xl bg-primary py-3 font-display font-extrabold uppercase text-primary-foreground disabled:opacity-50 hover:bg-primary/90 transition-colors"
        >
          {save.isPending ? t("profile.saving") : t("profile.save")}
        </Button>
      </div>

      <section className="mt-6 rounded-2xl border border-border bg-card p-6 space-y-3">
        <h2 className="font-display text-lg font-extrabold uppercase">{t("referral.invite_title")}</h2>
        <p className="text-sm text-muted-foreground">{t("referral.invite_body", { app: appName(i18n.language) })}</p>
        {shareCode.data ? (
          <ShareLink url={inviteUrl(shareCode.data)} message={t("referral.invite_message", { app: appName(i18n.language) })} />
        ) : shareCode.isError ? (
          <p role="alert" className="text-sm text-destructive">{friendlyError(shareCode.error, t)}</p>
        ) : (
          <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
        )}
      </section>
      <YourDataSection />
    </main>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block font-mono text-[10px] font-bold uppercase text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
