import { createFileRoute, Link } from "@tanstack/react-router";
import { Route as RouteIcon } from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { getProfile, updateProfile } from "@/lib/profiles.functions";
import type { Database } from "@/integrations/supabase/types";

type ConnectorType = Database["public"]["Enums"]["connector_type"];

export const Route = createFileRoute("/_authenticated/app/profile")({
  head: () => ({
    meta: [
      { title: "Mi perfil y vehículo | ChargeLink" },
      { name: "description", content: "Configura tu país, tu vehículo eléctrico y tus preferencias para recibir mejores recomendaciones de carga." },
      { property: "og:title", content: "Mi perfil y vehículo | ChargeLink" },
      { property: "og:description", content: "Configura tu país, tu vehículo eléctrico y tus preferencias para recibir mejores recomendaciones de carga." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { t, i18n } = useTranslation();
  const getFn = useServerFn(getProfile);
  const updateFn = useServerFn(updateProfile);
  const { data: profile, refetch } = useQuery({ queryKey: ["profile"], queryFn: () => getFn() });

  const [fullName, setFullName] = useState("");
  const [country, setCountry] = useState("CL");
  const [lang, setLang] = useState<"es" | "en" | "ar">("es");
  const [vehicleMake, setVehicleMake] = useState("");
  const [vehicleModel, setVehicleModel] = useState("");
  const [battery, setBattery] = useState<number | "">("");
  const [connector, setConnector] = useState<ConnectorType>("type2");

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name ?? "");
    setCountry(profile.country ?? "CL");
    setLang((profile.preferred_language as "es" | "en" | "ar") ?? "es");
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
          country,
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
    onError: (err) => toast.error((err as Error).message),
  });

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6">
      <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight">{t("profile.title")}</h1>
      <div className="mt-6 rounded-2xl border border-border bg-card p-6 space-y-4">
        <Field label={t("profile.full_name")}>
          <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("profile.country")}>
            <select value={country} onChange={(e) => setCountry(e.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary">
              <option value="CL">Chile</option>
              <option value="LB">Lebanon</option>
            </select>
          </Field>
          <Field label={t("profile.language")}>
            <select value={lang} onChange={(e) => setLang(e.target.value as "es" | "en" | "ar")} className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary">
              <option value="es">Español</option>
              <option value="en">English</option>
              <option value="ar">العربية</option>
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

        <button
          onClick={() => save.mutate()}
          disabled={save.isPending}
          className="w-full rounded-2xl bg-primary py-3 font-display font-extrabold uppercase text-primary-foreground disabled:opacity-50 hover:bg-primary/90 transition-colors"
        >
          {save.isPending ? t("profile.saving") : t("profile.save")}
        </button>
      </div>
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
