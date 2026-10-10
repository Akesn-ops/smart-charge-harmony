import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Sparkles } from "lucide-react";
import { PaymentMethodsChoices } from "@/components/PaymentMethods";
import { useServerFn } from "@tanstack/react-start";
import { ChargerPhotosEditor, type EditablePhoto } from "@/components/ChargerPhotosEditor";
import { saveChargerDetails } from "@/lib/charger-details.functions";
import { setChargerPaymentMethods } from "@/lib/payment-methods.functions";
import { toast } from "sonner";
import { suggestDynamicPrice } from "@/lib/ai.functions";
import { createCharger } from "@/lib/chargers.functions";
import type { Database } from "@/integrations/supabase/types";
import { AVG_LOCAL_PRICE_PER_KWH, CITIES, CITY_COORDS, COUNTRY_CODE, COUNTRY_NAME, CURRENCY, isCityCentre } from "@/lib/country";
import LocationPicker, { type PickedLocation } from "@/components/LocationPicker";
import { useCountry } from "@/components/CountryProvider";
import { APP_NAME } from "@/lib/brand";
import { friendlyError } from "@/lib/errors";

type ConnectorType = Database["public"]["Enums"]["connector_type"];

export const Route = createFileRoute("/_authenticated/host/new")({
  head: () => ({
    meta: [
      { title: `List a charger | ${APP_NAME}` },
      { name: "description", content: "Register your charging point in your country with address, connector and power, and an AI-suggested price per kWh." },
      { property: "og:title", content: `List a charger | ${APP_NAME}` },
      { property: "og:description", content: "Register your charging point in your country with address, connector, power and an AI-suggested price per kWh." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NewCharger,
});

function parsePrice(text: string): number | null {
  const match = text.match(/[\d.,]+/);
  if (!match) return null;
  const num = Number(match[0].replace(/,/g, ""));
  return Number.isFinite(num) && num > 0 ? num : null;
}

function NewCharger() {
  const { t } = useTranslation();
  const { settings } = useCountry();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [city, setCity] = useState(CITIES[0]?.name ?? "");
  const [loc, setLoc] = useState<PickedLocation>(() => {
    const [latitude, longitude] = CITIES[0]?.coords ?? settings?.mapCenter ?? [0, 0];
    return { address: "", latitude, longitude };
  });
  const address = loc.address;
  const [connector, setConnector] = useState<ConnectorType>("type2");
  const [powerKw, setPowerKw] = useState(22);
  const [price, setPrice] = useState(settings?.avgPricePerKwh ?? 0);
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState<EditablePhoto[]>([]);
  const [accessNote, setAccessNote] = useState("");
  const [methods, setMethods] = useState<string[]>([]);
  const saveMethodsFn = useServerFn(setChargerPaymentMethods);
  const saveDetailsFn = useServerFn(saveChargerDetails);

  const priceFn = useServerFn(suggestDynamicPrice);
  const priceSuggestion = useMutation({
    mutationFn: () => priceFn({ data: { city, power_kw: powerKw, connector, avgLocalPrice: AVG_LOCAL_PRICE_PER_KWH } }),
    onSuccess: (data) => {
      const parsed = parsePrice(data.text);
      if (parsed) setPrice(parsed);
    },
  });

  const createFn = useServerFn(createCharger);
  const create = useMutation({
    mutationFn: async () => {
      if (!loc.address.trim()) throw new Error(t("host.form.address_required"));
      if (isCityCentre(loc.latitude, loc.longitude)) throw new Error(t("host.form.pin_required"));
      const first = photos[0];
      if (!first) throw new Error(t("verify.photo_required"));
      const lat = loc.latitude;
      const lng = loc.longitude;
      const charger = await createFn({
        data: {
          name,
          description,
          address,
          city,
          country: COUNTRY_CODE,
          latitude: lat,
          longitude: lng,
          connector,
          power_kw: powerKw,
          price_per_kwh: price,
          currency: CURRENCY,
          visibility: "public",
          photo_path: first.path,
        },
      });
      await saveMethodsFn({ data: { chargerId: charger.id, methods } });
      await saveDetailsFn({ data: { id: charger.id, photoPaths: photos.map((p) => p.path), accessNote } });
      return charger;
    },
    onSuccess: () => {
      toast.success(t("verify.submitted"));
      void navigate({ to: "/host" });
    },
    onError: (err) => toast.error(friendlyError(err, t)),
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
        <ChargerPhotosEditor photos={photos} onChange={setPhotos} disabled={create.isPending} />
        <Field label={t("charger_page.access_note")}>
          <textarea value={accessNote} onChange={(e) => setAccessNote(e.target.value)} maxLength={500} rows={3} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
          <span className="block text-xs text-muted-foreground">{t("charger_page.access_help")}</span>
        </Field>
        <Field label={t("host.form.description")}>
          <input value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("host.form.city")}>
            <select
              value={city}
              onChange={(e) => {
                const next = e.target.value;
                setCity(next);
                // Only re-centre while the pin has not been placed yet.
                if (isCityCentre(loc.latitude, loc.longitude)) {
                  const [latitude, longitude] = CITY_COORDS[next] ?? CITIES[0]?.coords ?? settings?.mapCenter ?? [0, 0];
                  setLoc((l) => ({ ...l, latitude, longitude }));
                }
              }} className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary">
              {CITIES.map((c) => (
                <option key={c.name}>{c.name}</option>
              ))}
            </select>
          </Field>
          <Field label={t("host.form.country")}>
            <div className="w-full rounded-xl border border-border bg-muted px-3 py-2 font-mono text-sm text-muted-foreground">{COUNTRY_NAME}</div>
          </Field>
        </div>
        <LocationPicker value={loc} onChange={setLoc} />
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
            <input type="number" min={0.01} step={0.01} value={price} onChange={(e) => setPrice(Number(e.target.value))} required className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" />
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

        <PaymentMethodsChoices methods={methods} allowed={settings?.paymentMethods ?? []} onChange={setMethods} disabled={create.isPending} />
        <button
          type="submit"
          disabled={create.isPending}
          className="w-full rounded-2xl bg-primary py-3 font-display font-extrabold uppercase text-primary-foreground disabled:opacity-50 hover:bg-primary/90 transition-colors"
        >
          {create.isPending ? t("host.form.saving") : t("host.form.save")}
        </button>
        {create.error && <p className="font-mono text-xs text-destructive">{friendlyError(create.error, t)}</p>}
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
