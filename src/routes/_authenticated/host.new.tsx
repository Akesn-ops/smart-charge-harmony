import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Sparkles } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { suggestDynamicPrice } from "@/lib/ai.functions";
import { createCharger } from "@/lib/chargers.functions";
import type { Database } from "@/integrations/supabase/types";

type ConnectorType = Database["public"]["Enums"]["connector_type"];

export const Route = createFileRoute("/_authenticated/host/new")({
  head: () => ({
    meta: [
      { title: "Publicar un cargador | ChargeLink" },
      { name: "description", content: "Registra tu punto de carga con dirección, conector y potencia, con precio por kWh sugerido por IA." },
      { property: "og:title", content: "Publicar un cargador | ChargeLink" },
      { property: "og:description", content: "Registra tu punto de carga con dirección, conector y potencia, con precio por kWh sugerido por IA." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NewCharger,
});

const CITY_COORDS: Record<string, [number, number]> = {
  Santiago: [-33.44, -70.65],
  Beirut: [33.89, 35.5],
  Valparaíso: [-33.05, -71.61],
};

function parsePrice(text: string): number | null {
  const match = text.match(/[\d.,]+/);
  if (!match) return null;
  const num = Number(match[0].replace(/,/g, ""));
  return Number.isFinite(num) && num > 0 ? num : null;
}

function NewCharger() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("Santiago");
  const [country, setCountry] = useState<"CL" | "LB">("CL");
  const [connector, setConnector] = useState<ConnectorType>("type2");
  const [powerKw, setPowerKw] = useState(22);
  const [price, setPrice] = useState(200);
  const [description, setDescription] = useState("");

  const priceFn = useServerFn(suggestDynamicPrice);
  const priceSuggestion = useMutation({
    mutationFn: () => priceFn({ data: { city, power_kw: powerKw, connector, avgLocalPrice: country === "CL" ? 250 : 40 } }),
    onSuccess: (data) => {
      const parsed = parsePrice(data.text);
      if (parsed) setPrice(parsed);
    },
  });

  const createFn = useServerFn(createCharger);
  const create = useMutation({
    mutationFn: () => {
      const [lat, lng] = CITY_COORDS[city] ?? [-33.44, -70.65];
      return createFn({
        data: {
          name,
          description,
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
        },
      });
    },
    onSuccess: () => {
      toast.success(t("host.charger_created"));
      void navigate({ to: "/host" });
    },
    onError: (err) => toast.error((err as Error).message),
  });

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8">
      <span className="inline-block rounded-full bg-primary px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-primary-foreground">
        {t("host.form.new_badge")}
      </span>
      <h1 className="mt-3 font-display text-3xl font-extrabold uppercase tracking-tighter">{t("host.add_charger")}</h1>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
        className="mt-8 rounded-2xl border border-border bg-card p-6 space-y-4"
      >
        <Field label={t("host.form.name")}>
          <input value={name} onChange={(e) => setName(e.target.value)} required className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" />
        </Field>
        <Field label={t("host.form.description")}>
          <input value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" />
        </Field>
        <Field label={t("host.form.address")}>
          <input value={address} onChange={(e) => setAddress(e.target.value)} required className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("host.form.city")}>
            <select value={city} onChange={(e) => setCity(e.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary">
              <option>Santiago</option>
              <option>Beirut</option>
              <option>Valparaíso</option>
            </select>
          </Field>
          <Field label={t("host.form.country")}>
            <select value={country} onChange={(e) => setCountry(e.target.value as "CL" | "LB")} className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary">
              <option value="CL">Chile</option>
              <option value="LB">Lebanon</option>
            </select>
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t("host.form.connector")}>
            <select value={connector} onChange={(e) => setConnector(e.target.value as ConnectorType)} className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary">
              {(["type2", "ccs", "chademo", "nacs", "tesla", "schuko"] as ConnectorType[]).map((c) => (
                <option key={c} value={c}>{c.toUpperCase()}</option>
              ))}
            </select>
          </Field>
          <Field label={t("host.form.power")}>
            <input type="number" min={1} value={powerKw} onChange={(e) => setPowerKw(Number(e.target.value))} required className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" />
          </Field>
          <Field label={t("host.form.price")}>
            <input type="number" min={1} value={price} onChange={(e) => setPrice(Number(e.target.value))} required className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" />
          </Field>
        </div>

        <div className="rounded-2xl border border-primary/30 bg-primary/10 p-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold uppercase text-primary">{t("host.form.ai_suggested")}</span>
            <button
              type="button"
              onClick={() => priceSuggestion.mutate()}
              disabled={priceSuggestion.isPending}
              className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-1.5 font-mono text-[10px] font-bold uppercase text-primary-foreground disabled:opacity-50"
            >
              <Sparkles className="size-3" /> {priceSuggestion.isPending ? t("host.form.calculating") : t("host.form.calculate")}
            </button>
          </div>
          {priceSuggestion.data?.text && (
            <p className="mt-2 font-display text-lg font-extrabold text-primary">
              {priceSuggestion.data.text}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={create.isPending}
          className="w-full rounded-2xl bg-primary py-3 font-display font-extrabold uppercase text-primary-foreground disabled:opacity-50 hover:bg-primary/90 transition-colors"
        >
          {create.isPending ? t("host.form.saving") : t("host.form.save")}
        </button>
        {create.error && <p className="font-mono text-xs text-destructive">{(create.error as Error).message}</p>}
      </form>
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
