import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Sparkles } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { suggestDynamicPrice } from "@/lib/ai.functions";
import type { Database } from "@/integrations/supabase/types";

type ConnectorType = Database["public"]["Enums"]["connector_type"];

export const Route = createFileRoute("/_authenticated/host/new")({
  component: NewCharger,
});

function NewCharger() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [userId, setUserId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("Santiago");
  const [country, setCountry] = useState<"CL" | "LB">("CL");
  const [connector, setConnector] = useState<ConnectorType>("type2");
  const [powerKw, setPowerKw] = useState(22);
  const [price, setPrice] = useState(200);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  const priceFn = useServerFn(suggestDynamicPrice);
  const priceSuggestion = useMutation({
    mutationFn: () => priceFn({ data: { city, power_kw: powerKw, connector, avgLocalPrice: country === "CL" ? 250 : 40 } }),
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    setSaving(true);
    setError(null);
    // approximate coords per city
    const coords: Record<string, [number, number]> = {
      Santiago: [-33.44, -70.65],
      Beirut: [33.89, 35.5],
      Valparaíso: [-33.05, -71.61],
    };
    const [lat, lng] = coords[city] ?? [-33.44, -70.65];
    const { error: err } = await supabase.from("chargers").insert({
      host_id: userId,
      name,
      address,
      city,
      country,
      latitude: lat,
      longitude: lng,
      connector,
      power_kw: powerKw,
      price_per_kwh: price,
      currency: country === "CL" ? "CLP" : "USD",
      visibility: "public",
      is_available: true,
    });
    setSaving(false);
    if (err) return setError(err.message);
    void navigate({ to: "/host" });
  };

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8">
      <span className="inline-block rounded-full bg-primary px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-primary-foreground">
        {t("host.form.new_badge")}
      </span>
      <h1 className="mt-3 font-display text-3xl font-extrabold uppercase tracking-tighter">{t("host.add_charger")}</h1>

      <form onSubmit={submit} className="mt-8 rounded-2xl border border-border bg-card p-6 space-y-4">
        <Field label={t("host.form.name")}>
          <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
        </Field>
        <Field label={t("host.form.address")}>
          <input required value={address} onChange={(e) => setAddress(e.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label={t("host.form.country")}>
            <select value={country} onChange={(e) => { const v = e.target.value as "CL" | "LB"; setCountry(v); setCity(v === "CL" ? "Santiago" : "Beirut"); }} className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary">
              <option value="CL">{t("host.form.chile")}</option>
              <option value="LB">{t("host.form.lebanon")}</option>
            </select>
          </Field>
          <Field label={t("host.form.city")}>
            <select value={city} onChange={(e) => setCity(e.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary">
              {country === "CL" ? (
                <>
                  <option>Santiago</option>
                  <option>Valparaíso</option>
                </>
              ) : (
                <option>Beirut</option>
              )}
            </select>
          </Field>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <Field label={t("driver.connector")}>
            <select value={connector} onChange={(e) => setConnector(e.target.value as ConnectorType)} className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary">
              <option value="type2">Type 2</option>
              <option value="ccs">CCS</option>
              <option value="chademo">CHAdeMO</option>
              <option value="nacs">NACS</option>
              <option value="tesla">Tesla</option>
              <option value="schuko">Schuko</option>
            </select>
          </Field>
          <Field label={t("host.form.power_kw")}>
            <input type="number" min={3} max={400} required value={powerKw} onChange={(e) => setPowerKw(Number(e.target.value))} className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
          </Field>
          <Field label={t("host.form.price_label", { currency: country === "CL" ? "CLP" : "USD" })}>
            <input type="number" min={0} step="0.01" required value={price} onChange={(e) => setPrice(Number(e.target.value))} className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
          </Field>
        </div>

        <div className="rounded-xl border border-border bg-surface p-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-primary">
              <Sparkles className="size-3" /> {t("host.ai_price")}
            </span>
            <button
              type="button"
              onClick={() => priceSuggestion.mutate()}
              disabled={priceSuggestion.isPending}
              className="rounded-lg bg-primary px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-primary-foreground disabled:opacity-50 hover:bg-primary/90 transition-colors"
            >
              {priceSuggestion.isPending ? "..." : t("host.form.run")}
            </button>
          </div>
          {priceSuggestion.data && (
            <p className="mt-2 font-mono text-sm font-semibold text-primary">{priceSuggestion.data.text}</p>
          )}
        </div>

        {error && <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 font-mono text-xs text-destructive">{error}</div>}

        <button disabled={saving} className="w-full rounded-2xl bg-primary py-3 font-display font-extrabold uppercase text-primary-foreground disabled:opacity-50 hover:bg-primary/90 transition-colors">
          {saving ? t("common.loading") : t("common.save")}
        </button>
      </form>
    </main>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
