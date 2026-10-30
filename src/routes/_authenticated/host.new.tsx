import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight, Sparkles } from "lucide-react";
import { PaymentMethodsChoices } from "@/components/PaymentMethods";
import { useServerFn } from "@tanstack/react-start";
import { ChargerPhotosEditor, type EditablePhoto } from "@/components/ChargerPhotosEditor";
import { saveChargerDetails } from "@/lib/charger-details.functions";
import { setChargerPaymentMethods } from "@/lib/payment-methods.functions";
import { setChargerHours } from "@/lib/charger-hours.functions";
import { toast } from "sonner";
import { suggestDynamicPrice } from "@/lib/ai.functions";
import { createCharger } from "@/lib/chargers.functions";
import { CheckPhotoSlot } from "@/components/CheckPhotoSlot";
import { ConnectorPicker } from "@/components/ConnectorPicker";
import { plugPowerWarning } from "@/lib/charger-checks";
import type { UploadedPhoto } from "@/lib/charger-photo-upload";
import { Tag, Zap } from "lucide-react";
import type { Database } from "@/integrations/supabase/types";
import { AVG_LOCAL_PRICE_PER_KWH, CITIES, CITY_COORDS, COUNTRY_CODE, COUNTRY_NAME, CURRENCY, formatUsd, isCityCentre } from "@/lib/country";
import LocationPicker, { type PickedLocation } from "@/components/LocationPicker";
import { useCountry } from "@/components/CountryProvider";
import { APP_NAME } from "@/lib/brand";
import { friendlyError } from "@/lib/errors";
import { Button } from "@/components/ui/button";
import { WEEKDAYS, hoursProblem, type HoursRange } from "@/lib/opening-hours";
import { markHoursConfirmed } from "@/lib/host-kit";

type ConnectorType = Database["public"]["Enums"]["connector_type"];
const STEPS = ["s_location", "s_charger", "s_photos", "s_price", "s_hours", "s_review"] as const;

export const Route = createFileRoute("/_authenticated/host/new")({
  head: () => ({
    meta: [
      { title: `List a charger | ${APP_NAME}` },
      { name: "description", content: "Register your charging point in your country step by step: location, charger, photos, price, opening hours and review." },
      { property: "og:title", content: `List a charger | ${APP_NAME}` },
      { property: "og:description", content: "Register your charging point step by step: location, charger, photos, price, hours and review." },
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

const inputCls = "min-h-12 w-full rounded-md border border-border bg-background px-3 text-base focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function NewCharger() {
  const { t } = useTranslation();
  const { settings } = useCountry();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [submittedId, setSubmittedId] = useState<string>();
  const [step, setStep] = useState(0);
  const [stepError, setStepError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [city, setCity] = useState(CITIES[0]?.name ?? "");
  const [loc, setLoc] = useState<PickedLocation>(() => {
    const [latitude, longitude] = CITIES[0]?.coords ?? settings?.mapCenter ?? [0, 0];
    return { address: "", latitude, longitude };
  });
  const [connector, setConnector] = useState<ConnectorType>("type2");
  const [powerKw, setPowerKw] = useState(22);
  const [price, setPrice] = useState(settings?.avgPricePerKwh ?? 0);
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState<EditablePhoto[]>([]);
  const [plate, setPlate] = useState<UploadedPhoto | null>(null);
  const [powerPhoto, setPowerPhoto] = useState<UploadedPhoto | null>(null);
  // A plug/power mismatch is shown once; tapping Next again with the same values goes on.
  const [checkedPower, setCheckedPower] = useState("");
  const [accessNote, setAccessNote] = useState("");
  const [methods, setMethods] = useState<string[]>([]);
  const [always, setAlways] = useState(true);
  const [openDays, setOpenDays] = useState<number[]>([...WEEKDAYS]);
  const [opens, setOpens] = useState("08:00");
  const [closes, setCloses] = useState("22:00");
  const saveMethodsFn = useServerFn(setChargerPaymentMethods);
  const saveDetailsFn = useServerFn(saveChargerDetails);
  const saveHoursFn = useServerFn(setChargerHours);

  const ranges: HoursRange[] = always ? [] : openDays.map((weekday) => ({ weekday, opens, closes }));

  const priceFn = useServerFn(suggestDynamicPrice);
  const priceSuggestion = useMutation({
    mutationFn: () => priceFn({ data: { city, power_kw: powerKw, connector, avgLocalPrice: AVG_LOCAL_PRICE_PER_KWH } }),
    onSuccess: (data) => {
      const parsed = parsePrice(data.text);
      if (parsed) setPrice(parsed);
    },
  });

  const problemFor = (i: number): string | null => {
    if (i === 0) {
      if (!loc.address.trim()) return t("host.form.address_required");
      if (isCityCentre(loc.latitude, loc.longitude)) return t("host.form.pin_required");
    }
    if (i === 1) {
      if (!(powerKw >= 1)) return t("host_flow.err_power");
      if (!name.trim()) return t("host_flow.err_name");
    }
    if (i === 2) {
      if (!photos[0]) return t("host_flow.err_parking_photo");
      if (!plate) return t("host_flow.err_plate_photo");
    }
    if (i === 3 && !(price >= 0.01)) return t("host_flow.err_price");
    if (i === 4 && !always) {
      if (openDays.length === 0) return t("hours.invalid");
      const p = hoursProblem(ranges);
      if (p) return t(p === "overlap" ? "hours.error_overlap" : "hours.invalid");
    }
    return null;
  };

  const powerKey = `${connector}:${powerKw}`;
  const powerWarning = plugPowerWarning(connector, powerKw);

  const go = (to: number) => {
    if (to > step) {
      for (let i = step; i < to; i++) {
        const p = problemFor(i);
        if (p) { setStep(i); setStepError(p); return; }
        if (i === 1 && powerWarning && checkedPower !== powerKey) {
          setCheckedPower(powerKey);
          setStep(1);
          setStepError(t(`host_flow.warn_power_${powerWarning}`, { kw: powerKw, plug: t(`plugs.name_${connector}`) }));
          return;
        }
      }
    }
    setStepError(null);
    setStep(to);
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  };

  const createFn = useServerFn(createCharger);
  const create = useMutation({
    mutationFn: async () => {
      for (let i = 0; i < 5; i++) {
        const p = problemFor(i);
        if (p) { setStep(i); throw new Error(p); }
      }
      const first = photos[0];
      if (!first) throw new Error(t("verify.photo_required"));
      const charger = submittedId ? { id: submittedId } : await createFn({
        data: {
          name,
          description,
          address: loc.address,
          city,
          country: COUNTRY_CODE,
          latitude: loc.latitude,
          longitude: loc.longitude,
          connector,
          power_kw: powerKw,
          price_per_kwh: price,
          currency: CURRENCY,
          visibility: "public",
          photo_path: first.path,
          plate_photo_path: plate!.path,
          power_photo_path: powerPhoto?.path ?? null,
        },
      });
      setSubmittedId(charger.id);
      await saveMethodsFn({ data: { chargerId: charger.id, methods } });
      await saveDetailsFn({ data: { id: charger.id, photoPaths: photos.map((p) => p.path), accessNote } });
      await saveHoursFn({ data: { id: charger.id, hours: ranges } });
      markHoursConfirmed(charger.id);
      return charger;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["my-roles"] });
      await qc.invalidateQueries({ queryKey: ["host-chargers"] });
      toast.success(t("verify.submitted"));
      void navigate({ to: "/host/chargers" });
    },
    onError: (err) => toast.error(friendlyError(err, t)),
  });

  const total = STEPS.length;
  const pct = Math.round(((step + 1) / total) * 100);
  const last = step === total - 1;

  return (
    <main className="host-flow mx-auto w-full max-w-2xl flex-1 px-4 py-6 pb-32 sm:py-8">
      <h1 className="font-display text-2xl font-bold sm:text-3xl">{t("host.add_charger")}</h1>
      <div className="mt-4">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="font-semibold">{t(`host_flow.${STEPS[step]}`)}</span>
          <span className="text-muted-foreground">{t("host_flow.step_of", { step: step + 1, total })}</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={step + 1} aria-label={t("host_flow.step_of", { step: step + 1, total })}>
          <div className="h-full rounded-full bg-primary transition-all motion-reduce:transition-none" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <form
        onSubmit={(e) => { e.preventDefault(); if (last) create.mutate(); else go(step + 1); }}
        className="mt-6 space-y-5 rounded-lg border border-border bg-card p-4 sm:p-6"
        noValidate
      >
        {step === 0 && <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("host.form.city")}>
              <select value={city} onChange={(e) => {
                const next = e.target.value;
                setCity(next);
                // Only re-centre while the pin has not been placed yet.
                if (isCityCentre(loc.latitude, loc.longitude)) {
                  const [latitude, longitude] = CITY_COORDS[next] ?? CITIES[0]?.coords ?? settings?.mapCenter ?? [0, 0];
                  setLoc((l) => ({ ...l, latitude, longitude }));
                }
              }} className={inputCls}>
                {CITIES.map((c) => <option key={c.name}>{c.name}</option>)}
              </select>
            </Field>
            <Field label={t("host.form.country")}>
              <div className="flex min-h-12 items-center rounded-md border border-border bg-muted px-3 text-base text-muted-foreground">{COUNTRY_NAME}</div>
            </Field>
          </div>
          <LocationPicker value={loc} onChange={setLoc} />
        </>}

        {step === 1 && <>
          <Field label={t("host.form.connector")}>
            <ConnectorPicker value={connector} onChange={setConnector} />
          </Field>
          <Field label={`${t("host.form.power")}`}>
            <input type="number" inputMode="decimal" min={1} value={powerKw} onChange={(e) => setPowerKw(Number(e.target.value))} className={inputCls} dir="ltr" />
          </Field>
          <Field label={t("host.form.name")}>
            <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
          </Field>
          <Field label={t("host.form.description")}>
            <input value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} />
          </Field>
        </>}

        {step === 2 && <>
          <ChargerPhotosEditor photos={photos} onChange={setPhotos} disabled={create.isPending} title={t("host_flow.photos_public")} help={t("host_flow.photos_public_help")} />
          <section className="space-y-2" aria-label={t("host_flow.photos_check")}>
            <h2 className="text-sm font-semibold">{t("host_flow.photos_check")}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <CheckPhotoSlot label={t("host_flow.plate_label")} hint={t("host_flow.plate_hint")} icon={Tag} photo={plate} onChange={setPlate} disabled={create.isPending} />
              <CheckPhotoSlot label={t("host_flow.power_label")} hint={t("host_flow.power_hint")} icon={Zap} photo={powerPhoto} onChange={setPowerPhoto} optional disabled={create.isPending} />
            </div>
          </section>
          <Field label={t("charger_page.access_note")}>
            <textarea value={accessNote} onChange={(e) => setAccessNote(e.target.value)} maxLength={500} rows={4} className="w-full rounded-md border border-border bg-background px-3 py-3 text-base focus:border-primary focus:outline-none" />
            <details className="mt-1 text-sm text-muted-foreground"><summary className="min-h-11 cursor-pointer py-3">{t("admin_space.help")}</summary><p>{t("charger_page.access_help")}</p></details>
          </Field>
        </>}

        {step === 3 && <>
          <Field label={t("host.form.price")}>
            <input type="number" inputMode="decimal" min={0.01} step={0.01} value={price} onChange={(e) => setPrice(Number(e.target.value))} className={inputCls} dir="ltr" />
          </Field>
          <div className="rounded-lg border border-border bg-muted p-4">
            <Button type="button" variant="outline" onClick={() => priceSuggestion.mutate()} disabled={priceSuggestion.isPending} className="min-h-12 w-full">
              <Sparkles className="size-4" />{priceSuggestion.isPending ? t("host.form.calculating") : t("host.form.ai_suggested")}
            </Button>
            {priceSuggestion.data?.text && <p className="mt-3 text-sm font-semibold text-primary">{priceSuggestion.data.text}</p>}
            {priceSuggestion.error && <p role="alert" className="mt-3 text-sm text-destructive">{friendlyError(priceSuggestion.error, t)}</p>}
          </div>
          <PaymentMethodsChoices methods={methods} allowed={settings?.paymentMethods ?? []} onChange={setMethods} disabled={create.isPending} />
        </>}

        {step === 4 && <>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant={always ? "default" : "outline"} aria-pressed={always} onClick={() => setAlways(true)} className="h-auto min-h-12 whitespace-normal">{t("hours.open_24")}</Button>
            <Button type="button" variant={!always ? "default" : "outline"} aria-pressed={!always} onClick={() => setAlways(false)} className="h-auto min-h-12 whitespace-normal">{t("hours.set_hours")}</Button>
          </div>
          {!always && <>
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-muted-foreground">{t("host_flow.days_label")}</legend>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                {WEEKDAYS.map((d) => {
                  const on = openDays.includes(d);
                  return <Button key={d} type="button" variant={on ? "default" : "outline"} aria-pressed={on} onClick={() => setOpenDays((prev) => on ? prev.filter((x) => x !== d) : [...prev, d].sort())} className="min-h-12 px-1 text-sm">{t(`hours.days.${d}`)}</Button>;
                })}
              </div>
            </fieldset>
            <div className="grid grid-cols-2 gap-3" dir="ltr">
              <Field label={t("host_flow.opens")}><input type="time" value={opens} onChange={(e) => setOpens(e.target.value)} className={inputCls} /></Field>
              <Field label={t("host_flow.closes")}><input type="time" value={closes} onChange={(e) => setCloses(e.target.value)} className={inputCls} /></Field>
            </div>
            <details className="text-sm text-muted-foreground"><summary className="min-h-11 cursor-pointer py-3">{t("admin_space.help")}</summary><p>{t("hours.midnight_hint")}</p></details>
          </>}
        </>}

        {step === 5 && <dl className="divide-y divide-border">
          <Review label={t("host_flow.s_location")} value={`${loc.address || "—"} · ${city}`} onEdit={() => go(0)} />
          <Review label={t("host_flow.s_charger")} value={`${name || "—"} · ${connector.toUpperCase()} · ${powerKw} kW`} onEdit={() => go(1)} />
          <Review label={t("host_flow.s_photos")} value={`${photos.length} / 4 · ${t("host_flow.plate_label")}${powerPhoto ? ` · ${t("host_flow.power_label")}` : ""}${accessNote ? ` · ${t("charger_page.access_note")}` : ""}`} onEdit={() => go(2)} />
          <Review label={t("host_flow.s_price")} value={`${formatUsd(price)}/kWh${methods.length ? ` · ${methods.map((m) => t(`pay_methods.m_${m}`, { defaultValue: m })).join(", ")}` : ""}`} onEdit={() => go(3)} />
          <Review label={t("host_flow.s_hours")} value={always ? t("hours.open_24") : `${openDays.map((d) => t(`hours.days.${d}`)).join(", ")} · ${opens}–${closes}`} onEdit={() => go(4)} />
        </dl>}
        {step === 5 && <p className="text-sm text-muted-foreground">{t("host_flow.next_step")}</p>}

        {(stepError || create.error) && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-destructive">{stepError ?? friendlyError(create.error, t)}</p>}

        <div className="host-flow-nav fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto grid max-w-2xl grid-cols-[auto_minmax(0,1fr)] gap-2">
            <Button type="button" variant="outline" className="min-h-12" disabled={create.isPending} onClick={() => step === 0 ? void navigate({ to: "/account" }) : go(step - 1)}>
              <ArrowLeft className="size-4 rtl:-scale-x-100" />{t("common.back")}
            </Button>
            <Button type="submit" className="min-h-12" disabled={create.isPending}>
              {last ? (create.isPending ? t("host.form.saving") : t("host_flow.submit")) : <>{t("host_flow.next")}<ArrowRight className="size-4 rtl:-scale-x-100" /></>}
            </Button>
          </div>
        </div>
      </form>
    </main>
  );
}

function Review({ label, value, onEdit }: { label: string; value: string; onEdit: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
      <div className="min-w-0">
        <dt className="text-sm text-muted-foreground">{label}</dt>
        <dd className="mt-0.5 break-words text-base font-medium">{value}</dd>
      </div>
      <Button type="button" variant="ghost" className="min-h-11" onClick={onEdit}>{t("host_flow.edit_step")}</Button>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
