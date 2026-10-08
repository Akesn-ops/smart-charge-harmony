import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery, useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Sparkles, Zap, Filter, Route as RouteIcon } from "lucide-react";
import { listPublicChargers } from "@/lib/chargers.functions";
import { VerifiedBadge } from "@/components/Support";
import { recommendCharger } from "@/lib/ai.functions";
import { ensureDemoNetwork } from "@/lib/demo.functions";
import { HowItWorks } from "@/components/HowItWorks";
import { Skeleton } from "@/components/ui/skeleton";
import type { MapCharger } from "@/lib/map-types";
import { COUNTRY_CODE, MAP_CENTER, formatUsd } from "@/lib/country";

const ChargerMap = lazy(() => import("@/components/MapboxMap"));

const chargersQuery = () =>
  queryOptions({
    queryKey: ["chargers", "public"],
    queryFn: () => listPublicChargers(),
    staleTime: 60_000,
  });

export const Route = createFileRoute("/_authenticated/app/")({
  head: () => ({
    meta: [
      { title: "Explore chargers | ChargeLink Lebanon" },
      { name: "description", content: "Live map of EV charging points in Lebanon with price, power and availability, plus an AI pick based on your battery and location." },
      { property: "og:title", content: "Explore chargers | ChargeLink Lebanon" },
      { property: "og:description", content: "Find the best EV charger near you in Lebanon and book a slot in seconds." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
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
  

  // Never show an empty map on a fresh deployment: seed the demo network once.
  const seedFn = useServerFn(ensureDemoNetwork);
  const seed = useQuery({
    queryKey: ["ensure-demo-network"],
    queryFn: () => seedFn(),
    enabled: chargers.length === 0,
    staleTime: Infinity,
    retry: false,
  });
  useEffect(() => {
    if ((seed.data?.seeded ?? 0) > 0) void qc.invalidateQueries({ queryKey: ["chargers", "public"] });
  }, [seed.data, qc]);

  const center: [number, number] = MAP_CENTER;

  const filtered = useMemo(() => {
    return chargers.filter((c) => {
      if (c.country !== COUNTRY_CODE) return false;
      if (connectorFilter !== "all" && c.connector !== connectorFilter) return false;
      if (availableOnly && !c.is_available) return false;
      return true;
    });
  }, [chargers, connectorFilter, availableOnly]);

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
          preferences: `Preferred language: ${t("brand") === "شارج لينك" ? "Arabic" : "English"}. Country: Lebanon.`,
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
        <div className="border-b border-border px-4 pt-4">
          <h1 className="font-display text-2xl font-extrabold uppercase tracking-tighter">
            {t("driver.explore_title", "Explore EV charging stations in Lebanon")}
          </h1>
        </div>

        {/* First-run guidance */}
        <div className="border-b border-border p-4 pb-0 empty:hidden">
          <HowItWorks role="driver" />
        </div>

        {/* Trip planner CTA */}
        <div className="border-b border-border p-4">
          <Link
            to="/app/trip"
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 font-display font-extrabold uppercase text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            <RouteIcon className="size-4" /> {t("nav.trip")}
          </Link>
        </div>

        {/* Filters */}
        <div className="border-b border-border p-4">

          <div className="mb-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              <Filter className="size-3" /> {t("driver.filter")}
            </span>
            <span className="rounded-lg border border-primary/30 bg-surface px-2 py-1 font-mono text-[10px] font-bold uppercase text-primary">
              Lebanon
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {CONNECTORS.map((c) => (
              <button
                key={c}
                onClick={() => setConnectorFilter(c)}
                className={`rounded-lg border px-3 py-1.5 font-mono text-[11px] font-bold uppercase transition-colors ${connectorFilter === c ? "bg-primary text-primary-foreground border-primary" : "bg-background border-border hover:border-primary/30"}`}
              >
                {c}
              </button>
            ))}
            <button
              onClick={() => setAvailableOnly((v) => !v)}
              className={`rounded-lg border px-3 py-1.5 font-mono text-[11px] font-bold uppercase transition-colors ${availableOnly ? "bg-success text-primary-foreground border-success" : "bg-background border-border hover:border-primary/30"}`}
            >
              ● {t("driver.available")}
            </button>
          </div>
        </div>

        {/* AI Pick */}
        <div className="border-b border-border bg-primary p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-primary-foreground px-2 py-1 font-mono text-[10px] font-bold uppercase text-primary">
              <Sparkles className="size-3" /> {t("driver.ai_pick")}
            </span>
            <button
              onClick={() => rec.mutate()}
              disabled={rec.isPending || filtered.length === 0}
              className="rounded-lg bg-primary-foreground px-3 py-1 font-mono text-[10px] font-bold uppercase text-primary disabled:opacity-50"
            >
              {rec.isPending ? t("driver.asking") : t("driver.run_ai")}
            </button>
          </div>
          <p className="font-display text-sm font-bold text-primary-foreground">
            {rec.data?.text ?? t("driver.ai_pick_reason")}
          </p>
        </div>

        {/* Results */}
        <div>
          {filtered.length === 0 && seed.isFetching && (
            <div className="space-y-2 p-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="rounded-2xl border border-border bg-card p-4">
                  <Skeleton className="h-4 w-2/5" />
                  <Skeleton className="mt-2 h-3 w-1/3" />
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <Skeleton className="h-10 rounded-xl" />
                    <Skeleton className="h-10 rounded-xl" />
                    <Skeleton className="h-10 rounded-xl" />
                  </div>
                </div>
              ))}
            </div>
          )}
          {filtered.length === 0 && !seed.isFetching && (
            <div className="p-6 text-center">
              <p className="font-mono text-xs uppercase text-muted-foreground">{t("driver.no_results")}</p>
            </div>
          )}

          {filtered.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedId(c.id)}
              className={`block w-full border-b border-border p-4 text-left transition-colors ${selectedId === c.id ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
            >
              <div className="flex items-start justify-between gap-3">
                {c.photo_url && <img src={c.photo_url} alt={c.name} loading="lazy" className="size-12 shrink-0 rounded-lg object-cover" />}
                <div className="flex-1">
                  <div className="font-display text-base font-extrabold uppercase">{c.name}</div>
                  <VerifiedBadge status={c.approval_status} className="mt-1" />
                  <div className="mt-0.5 font-mono text-[10px] uppercase text-muted-foreground">{c.city}, {c.country}</div>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${c.is_available ? "border-success/50 bg-success/15 text-success" : "border-border bg-muted text-muted-foreground"}`}
                >
                  <span className="size-1.5 rounded-full bg-current" /> {c.is_available ? t("driver.available") : t("driver.busy")}
                </span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <Metric label={t("driver.power")} value={`${c.power_kw}kW`} />
                <Metric label={t("driver.price")} value={formatUsd(c.price_per_kwh)} />
                <Metric label={t("driver.connector")} value={c.connector.toUpperCase()} />
              </div>
            </button>
          ))}
        </div>
      </aside>

      {/* Map */}
      <section className="relative flex-1 min-h-[400px] lg:h-[calc(100vh-57px)]">
        <Suspense fallback={<div className="grid h-full place-items-center bg-surface text-primary font-mono text-xs uppercase">{t("driver.loading_map")}</div>}>
          <ChargerMap chargers={mapChargers} center={center} selectedId={selectedId} onSelect={setSelectedId} />
        </Suspense>

        {selected && (
          <div className="absolute bottom-4 left-4 right-4 z-[1000] mx-auto max-w-md">
            <div className="rounded-2xl border border-primary/40 bg-background/95 p-4 shadow-2xl backdrop-blur-xl">
              {selected.photo_url && <img src={selected.photo_url} alt={selected.name} className="mb-3 h-28 w-full rounded-xl object-cover" />}
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="font-mono text-[10px] uppercase text-muted-foreground">{selected.city}</div>
                  <h3 className="font-display text-xl font-extrabold uppercase">{selected.name}</h3>
                  <VerifiedBadge status={selected.approval_status} className="mt-1" />
                </div>
                <button
                  onClick={() => setSelectedId(undefined)}
                  className="font-mono text-xs underline text-muted-foreground hover:text-foreground"
                  aria-label={t("common.close")}
                >
                  ✕
                </button>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <Metric label={t("driver.power")} value={`${selected.power_kw}kW`} />
                <Metric label={t("driver.price")} value={formatUsd(selected.price_per_kwh)} />
                <Metric label={t("driver.rating")} value={`★ ${Number(selected.rating ?? 0).toFixed(1)}`} />
              </div>
              <button
                disabled={!selected.is_available}
                onClick={() => navigate({ to: "/app/chargers/$id", params: { id: selected.id } })}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 font-display font-extrabold uppercase text-primary-foreground disabled:opacity-50 disabled:cursor-not-allowed hover:bg-primary/90 transition-colors"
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
    <div className="rounded-lg border border-border bg-background p-2">
      <div className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="mt-0.5 font-display text-sm font-extrabold">{value}</div>
    </div>
  );
}
