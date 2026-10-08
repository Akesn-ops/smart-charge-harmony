import { Suspense, lazy, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useServerFn } from "@tanstack/react-start";
import { ClientOnly } from "@tanstack/react-router";
import PlaceSearch from "@/components/PlaceSearch";
import { reversePlace } from "@/lib/places.functions";
import { isCityCentre } from "@/lib/country";

const PinMap = lazy(() => import("@/components/PinMap"));

export type PickedLocation = { address: string; latitude: number; longitude: number };

/** Address search + draggable pin, both feeding one lat/lng. The pin wins. */
export default function LocationPicker({
  value,
  onChange,
}: {
  value: PickedLocation;
  onChange: (v: PickedLocation) => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith("en") ? "en" : i18n.language?.startsWith("fr") ? "fr" : "ar";
  const reverse = useServerFn(reversePlace);
  const dragId = useRef(0);
  const centre = isCityCentre(value.latitude, value.longitude);

  const onDrag = async (lat: number, lng: number) => {
    const id = ++dragId.current;
    onChange({ ...value, latitude: lat, longitude: lng });
    try {
      const p = await reverse({ data: { latitude: lat, longitude: lng, lang } });
      if (id !== dragId.current || !p) return;
      const address = [p.name, p.detail].filter(Boolean).join(", ");
      onChange({ address, latitude: lat, longitude: lng });
    } catch {
      /* keep the pin, address stays as typed */
    }
  };

  return (
    <div className="space-y-2">
      <PlaceSearch
        label={t("host.form.address")}
        placeholder={t("host.form.address_ph")}
        value={value.address ? { id: "cur", name: value.address, detail: "", latitude: value.latitude, longitude: value.longitude } : null}
        onChange={(p) => {
          if (!p) return;
          dragId.current++;
          onChange({ address: [p.name, p.detail].filter(Boolean).join(", "), latitude: p.latitude, longitude: p.longitude });
        }}
      />
      <p className="text-[11px] text-muted-foreground">{t("host.form.pin_help")}</p>
      <ClientOnly fallback={<div className="h-64 rounded-xl border border-border bg-surface" />}>
        <Suspense fallback={<div className="h-64 rounded-xl border border-border bg-surface" />}>
          <PinMap lat={value.latitude} lng={value.longitude} onDrag={onDrag} />
        </Suspense>
      </ClientOnly>
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
        <span className="text-muted-foreground">{t("host.form.coords")}</span>
        <span dir="ltr" className="font-bold">
          {value.latitude.toFixed(6)}, {value.longitude.toFixed(6)}
        </span>
      </div>
      {centre && (
        <p role="alert" className="rounded-xl border border-warning/50 bg-warning/15 p-2 text-xs text-warning">
          {t("host.form.pin_required")}
        </p>
      )}
    </div>
  );
}
