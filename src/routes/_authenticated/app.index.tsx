import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Suspense, lazy, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Sparkles, Zap, Filter, Plus } from "lucide-react";
import { listPublicChargers } from "@/lib/chargers.functions";
import { recommendCharger } from "@/lib/ai.functions";
import { seedDemoChargers } from "@/lib/sessions.functions";
import type { MapCharger } from "@/components/ChargerMap";

const ChargerMap = lazy(() => import("@/components/ChargerMap"));

const chargersQuery = () =>
  queryOptions({
    queryKey: ["chargers", "public"],
    queryFn: () => listPublicChargers(),
    staleTime: 60_000,
  });

export const Route = createFileRoute("/_authenticated/app/")({
  loader: ({ context }) => {
    context.queryClient.ensureQueryData(chargersQuery());
  },
  component: DriverExplore,
});

const CONNECTORS = ["all", "type2", "ccs", "chademo", "nacs"] as const;

function haversine(a: [number, number], b: [number, number]) {
  const R = 6371;
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

function DriverExplore() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: chargers } = useSuspenseQuery(chargersQuery());
  const [connectorFilter, setConnectorFilter] = useState<(typeof CONNECTORS)[number]>("all");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | undefined>();
  const [countryFocus, setCountryFocus] = useState<"CL" | "LB">("CL");

  const seedFn = useServerFn(seedDemoChargers);
  const seed = useMutation({
    mutationFn: () => seedFn(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["chargers", "public"] }),
  });

  const center: [number, number] = countryFocus === "CL" ? [-33.44, -70.65] : [33.89, 35.5];

  const filtered = useMemo(() => {
    return chargers.filter((c) => {
      if (c.country !== countryFocus) return false;
      if (connectorFilter !== "all" && c.connector !== connectorFilter) return false;
      if (availableOnly && !c.is_available) return false;
      return true;
    });
  }, [chargers, connectorFilter, availableOnly, countryFocus]);

  const mapChargers: MapCharger[] = filtered.map((c) => ({
    id: c.id,
    name: c.name,
    latitude: Number(c.latitude),
    longitude: Number(c.longitude),
    price_per_kwh: Number(c.price_per_kwh),
    currency: c.currency,
    power_kw: Number(c.power_kw),
    is_available: c.is_available,
    city: c.city,
  }));

  const selected = filtered.find((c) => c.id === selectedId);

  const recommendFn = useServerFn(recommendCharger);
  const rec = useMutation({
    mutationFn: () =>
      recommendFn({
        data: {
          latitude: center[0],
          longitude: center[1],
          batteryPercent: 25,
          preferences: `Idioma preferido: ${t("brand") === "شارج لينك" ? "árabe" : "español"}`,
          chargers: mapChargers.slice(0, 12).map((c) => {
            const src = filtered.find((x) => x.id === c.id)!;
            return {
              id: c.id,
              name: c.name,
              city: src.city,
              distanceKm: haversine(center, [c.latitude, c.longitude]),
              power_kw: c.power_kw,
              price_per_kwh: c.price_per_kwh,
              currency: c.currency,
              connector: src.connector,
              is_available: c.is_available,
              rating: Number(src.rating ?? 0),
            };
          }),
        },
      }),
  });

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      {/* Left panel (filters + AI + results) */}
      <aside className="w-full border-r border-border bg-background lg:w-[420px] lg:overflow-y-auto lg:max-h-[calc(100vh-57px)]">
        {/* Filters */}
        <div className="border-b border-border p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              <Filter className="size-3" /> {t("driver.filter")}
            </span>
            <div className="flex gap-1">
              {(["CL", "LB"] as const).map((cc) => (
                <button
                  key={cc}
                  onClick={() => setCountryFocus(cc)}
                  className={`px-2 py-1 font-mono text-[10px] font-bold uppercase ${countryFocus === cc ? "bg-ink text-electric" : "bg-background border-2 border-ink"}`}
                >
                  {cc}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {CONNECTORS.map((c) => (
              <button
                key={c}
                onClick={() => setConnectorFilter(c)}
                className={`brut-inset px-3 py-1.5 font-mono text-[11px] font-bold uppercase ${connectorFilter === c ? "bg-electric text-ink" : "bg-background"}`}
              >
                {c}
              </button>
            ))}
            <button
              onClick={() => setAvailableOnly((v) => !v)}
              className={`brut-inset px-3 py-1.5 font-mono text-[11px] font-bold uppercase ${availableOnly ? "bg-success text-ink" : "bg-background"}`}
            >
              ● {t("driver.available")}
            </button>
          </div>
        </div>

        {/* AI Pick */}
        <div className="border-b border-border bg-electric p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 bg-ink px-2 py-1 font-mono text-[10px] font-bold uppercase text-electric">
              <Sparkles className="size-3" /> {t("driver.ai_pick")}
            </span>
            <button
              onClick={() => rec.mutate()}
              disabled={rec.isPending || filtered.length === 0}
              className="brut bg-ink px-3 py-1 font-mono text-[10px] font-bold uppercase text-electric disabled:opacity-50"
            >
              {rec.isPending ? t("driver.asking") : t("driver.run_ai")}
            </button>
          </div>
          <p className="font-display text-sm font-bold text-ink">
            {rec.data?.text ?? t("driver.ai_pick_reason")}
          </p>
        </div>

        {/* Results */}
        <div>
          {filtered.length === 0 && (
            <div className="p-6 text-center">
              <p className="mb-3 font-mono text-xs uppercase text-muted-foreground">{t("driver.no_results")}</p>
              <button
                onClick={() => seed.mutate()}
                disabled={seed.isPending}
                className="brut inline-flex items-center gap-2 rounded-2xl bg-electric px-4 py-2 font-display font-extrabold uppercase text-ink disabled:opacity-50"
              >
                <Plus className="size-4" strokeWidth={3} />
                {seed.isPending ? t("driver.seeding") : t("driver.seed_cta")}
              </button>
            </div>
          )}
          {filtered.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedId(c.id)}
              className={`block w-full border-b border-border p-4 text-left transition-colors ${selectedId === c.id ? "bg-electric" : "hover:bg-muted"}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-display text-base font-extrabold uppercase">{c.name}</div>
                  <div className="mt-0.5 font-mono text-[10px] uppercase text-muted-foreground">{c.city}, {c.country}</div>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 border-2 border-ink px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${c.is_available ? "bg-success text-ink" : "bg-muted text-muted-foreground"}`}
                >
                  <span className="size-1.5 bg-ink" /> {c.is_available ? t("driver.available") : t("driver.busy")}
                </span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <Metric label={t("driver.power")} value={`${c.power_kw}kW`} />
                <Metric label={t("driver.price")} value={`${c.currency === "USD" ? "$" : ""}${c.price_per_kwh}${c.currency !== "USD" ? " " + c.currency : ""}`} />
                <Metric label={t("driver.connector")} value={c.connector.toUpperCase()} />
              </div>
            </button>
          ))}
        </div>
      </aside>

      {/* Map */}
      <section className="relative flex-1 min-h-[400px] lg:h-[calc(100vh-57px)]">
        <Suspense fallback={<div className="grid h-full place-items-center bg-ink text-electric font-mono text-xs uppercase">{t("driver.loading_map")}</div>}>
          <ChargerMap chargers={mapChargers} center={center} selectedId={selectedId} onSelect={setSelectedId} />
        </Suspense>

        {selected && (
          <div className="absolute bottom-4 left-4 right-4 z-[1000] mx-auto max-w-md">
            <div className="brut-lg bg-background p-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="font-mono text-[10px] uppercase text-muted-foreground">{selected.city}</div>
                  <h3 className="font-display text-xl font-extrabold uppercase">{selected.name}</h3>
                </div>
                <button
                  onClick={() => setSelectedId(undefined)}
                  className="font-mono text-xs underline"
                  aria-label={t("common.close")}
                >
                  ✕
                </button>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <Metric label={t("driver.power")} value={`${selected.power_kw}kW`} />
                <Metric label={t("driver.price")} value={`${selected.currency === "USD" ? "$" : ""}${selected.price_per_kwh}${selected.currency !== "USD" ? " " + selected.currency : ""}`} />
                <Metric label={t("driver.rating")} value={`★ ${Number(selected.rating ?? 0).toFixed(1)}`} />
              </div>
              <button
                disabled={!selected.is_available}
                onClick={() => navigate({ to: "/app/chargers/$id", params: { id: selected.id } })}
                className="brut-lg rounded-2xl mt-4 w-full bg-electric py-3 font-display font-extrabold uppercase text-ink disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
              >
                <Zap className="size-4" strokeWidth={3} /> {t("driver.book")}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="brut-inset bg-background p-2">
      <div className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="mt-0.5 font-display text-sm font-extrabold">{value}</div>
    </div>
  );
}
