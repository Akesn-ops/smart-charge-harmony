import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery, useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Suspense, lazy, useEffect, useMemo, useState, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Sparkles, Zap, ChevronUp, ChevronDown, Route as RouteIcon } from "lucide-react";
import { MapSearch } from "@/components/MapSearch";
import { PowerStatusLine } from "@/components/PowerStatus";
import { usePowerStatuses } from "@/hooks/usePowerStatuses";
import { isPoweredNow } from "@/lib/power-status";
import { listPublicChargers } from "@/lib/chargers.functions";
import { VerifiedBadge } from "@/components/Support";
import { recommendCharger } from "@/lib/ai.functions";
import { ensureDemoNetwork } from "@/lib/demo.functions";
import { HowItWorks } from "@/components/HowItWorks";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import type { MapCharger } from "@/lib/map-types";
import { MAP_CENTER, formatUsd } from "@/lib/country";
import { DemoTag } from "@/components/DemoTag";
import { useCountry } from "@/components/CountryProvider";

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
      { title: "Explore chargers | ChargeLink" },
      { name: "description", content: "Live map of EV charging points in your country with price, power and availability, plus an AI pick based on your battery and location." },
      { property: "og:title", content: "Explore chargers | ChargeLink" },
      { property: "og:description", content: "Find the best EV charger near you in your country and book a slot in seconds." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => {
    return context.queryClient.ensureQueryData(chargersQuery());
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
  const { t, i18n } = useTranslation();
  const { settings } = useCountry();
  const copy = i18n.language.startsWith("ar") ? { search: "ابحث عن اسم البورن أو المدينة", nearby: "بورنات قريبة", distance: "المسافة الجغرافية", all: "الكل", details: "التفاصيل", expand: "توسيع القائمة", collapse: "تصغير القائمة", noPower: "لا كهرباء" } : i18n.language.startsWith("fr") ? { search: "Nom de la borne ou ville", nearby: "Bornes à proximité", distance: "Distance géographique", all: "Toutes", details: "Détails", expand: "Agrandir la liste", collapse: "Réduire la liste", noPower: "Sans alimentation" } : { search: "Search charger or city", nearby: "Nearby chargers", distance: "Geographic distance", all: "All", details: "Details", expand: "Expand charger list", collapse: "Collapse charger list", noPower: "No power" };
  const [center, setCenter] = useState<[number, number]>(settings?.mapCenter ?? MAP_CENTER);
  useEffect(() => { if (settings) setCenter(settings.mapCenter); }, [settings?.code]);
  const [expanded, setExpanded] = useState(false);
  const screenRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const screen = screenRef.current;
    if (!screen) return;
    const update = () => screen.style.setProperty("--explore-top", `${screen.getBoundingClientRect().top}px`);
    update();
    const observer = new ResizeObserver(update);
    if (screen.parentElement) observer.observe(screen.parentElement);
    window.addEventListener("resize", update);
    return () => { observer.disconnect(); window.removeEventListener("resize", update); };
  }, []);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: chargers } = useSuspenseQuery(chargersQuery());
  const [connectorFilter, setConnectorFilter] = useState<(typeof CONNECTORS)[number]>("all");
  const [selectedId, setSelectedId] = useState<string | undefined>();
  const [poweredOnly, setPoweredOnly] = useState(false);
  const { reports, now } = usePowerStatuses();
  

  // Never show an empty map on a fresh deployment: seed the demo network once.
  const seedFn = useServerFn(ensureDemoNetwork);
  const seed = useQuery({
    queryKey: ["ensure-demo-network"],
    queryFn: () => seedFn(),
    enabled: chargers.length === 0 && settings?.code === "LB",
    staleTime: Infinity,
    retry: false,
  });
  useEffect(() => {
    if ((seed.data?.seeded ?? 0) > 0) void qc.invalidateQueries({ queryKey: ["chargers", "public"] });
  }, [seed.data, qc]);

  const filtered = useMemo(() => {
    return chargers.filter((c) => {
      if (poweredOnly && !isPoweredNow(reports.get(c.id), now)) return false;
      if (connectorFilter !== "all" && c.connector !== connectorFilter) return false;
      return true;
    }).sort((a, b) => haversine(center, [Number(a.latitude), Number(a.longitude)]) - haversine(center, [Number(b.latitude), Number(b.longitude)]));
  }, [chargers, connectorFilter, center, poweredOnly, reports, now]);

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
    is_demo: c.is_demo,
    powerReport: reports.get(c.id),
  }));

  const selected = filtered.find((c) => c.id === selectedId) ?? filtered[0];

  const recommendFn = useServerFn(recommendCharger);
  const rec = useMutation({
    mutationFn: () =>
      recommendFn({
        data: {
          latitude: center[0],
          longitude: center[1],
          batteryPercent: 25,
          preferences: `Preferred language: ${i18n.language}. Country: ${settings?.name ?? ""}.`,
          chargers: mapChargers.slice(0, 12).map((c) => {
            const src = filtered.find((x) => x.id === c.id);
            return {
              id: c.id,
              name: c.name,
              city: src?.city ?? "",
              distanceKm: haversine(center, [c.latitude, c.longitude]),
              power_kw: c.power_kw,
              price_per_kwh: c.price_per_kwh,
              currency: c.currency,
              connector: src?.connector ?? "type2",
              is_available: c.is_available,
              rating: Number(src?.rating ?? 0),
            };
          }),
        },
      }),
  });

  return (
    <div ref={screenRef} className="explore-screen explore-map relative isolate w-full overflow-hidden">
      <h1 className="sr-only">{t("driver.explore_title")}</h1>
      <div className="absolute inset-0">
        <Suspense fallback={<div className="grid h-full place-items-center bg-surface text-sm text-muted-foreground">{t("driver.loading_map")}</div>}>
          <ChargerMap chargers={mapChargers} center={center} selectedId={selected?.id} onSelect={setSelectedId} bottomPadding={expanded ? 370 : 245} />
        </Suspense>
      </div>
      <div className="absolute inset-x-3 top-3 z-10 mx-auto max-w-2xl space-y-2 sm:inset-x-5">
        <MapSearch chargers={chargers} onSelect={(result) => { setCenter([result.latitude, result.longitude]); setSelectedId(result.chargerId); }}>
          <Button asChild variant="ghost" size="icon" className="min-h-11 min-w-11" aria-label={t("nav.trip")} title={t("nav.trip")}><Link to="/app/trip"><RouteIcon /></Link></Button>
        </MapSearch>
        <div className="flex gap-2 overflow-x-auto pb-1" aria-label={t("driver.filter")}>
          <Button size="sm" variant={poweredOnly ? "default" : "outline"} aria-pressed={poweredOnly} onClick={() => setPoweredOnly((value) => !value)} className="explore-floating min-h-11 shrink-0 rounded-full px-4"><Zap className="size-4" />{t("power.powered_filter")}</Button>
          {CONNECTORS.map((c) => <Button key={c} size="sm" variant={connectorFilter === c ? "default" : "outline"} aria-pressed={connectorFilter === c} onClick={() => setConnectorFilter(c)} className="explore-floating min-h-11 shrink-0 rounded-full px-4">{c === "all" ? copy.all : c.toUpperCase()}</Button>)}
        </div>
      </div>
      <section aria-label={copy.nearby} className="explore-floating absolute inset-x-0 bottom-0 z-20 flex max-h-[66%] flex-col rounded-t-lg border border-border bg-card sm:inset-x-5 sm:bottom-5 sm:mx-auto sm:max-w-2xl sm:rounded-lg">
        <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-2">
          <div><h2 className="text-base font-semibold">{copy.nearby}</h2><p className="text-xs text-muted-foreground">{filtered.length} · {copy.distance}</p></div>
          <Button variant="ghost" size="icon" className="min-h-11 min-w-11" onClick={() => setExpanded((v) => !v)} aria-label={expanded ? copy.collapse : copy.expand} aria-expanded={expanded}>{expanded ? <ChevronDown /> : <ChevronUp />}</Button>
        </div>
        <div className={`min-h-0 overflow-y-auto overscroll-contain ${expanded ? "max-h-80" : "max-h-32"}`}>
          {filtered.length === 0 && <div className="p-4 text-sm text-muted-foreground">{seed.isFetching ? <Skeleton className="h-12 w-full" /> : t("driver.no_results")}</div>}
          {filtered.map((c) => (
            <Button key={c.id} variant="ghost" onClick={() => setSelectedId(c.id)} aria-pressed={selected?.id === c.id} className={`h-auto min-h-24 w-full justify-start gap-3 whitespace-normal rounded-none border-b border-border px-4 py-3 text-start hover:bg-muted ${selected?.id === c.id ? "bg-secondary" : "bg-card"}`}>
              {c.photo_url ? <img src={c.photo_url} alt={c.name} loading="lazy" className="size-14 shrink-0 rounded-md object-cover" /> : <span className="grid size-14 shrink-0 place-items-center rounded-md bg-muted"><Zap className="text-muted-foreground" /></span>}
              <span className="min-w-0 flex-1">
                <span className={`block break-words text-sm font-semibold ${c.is_available ? "" : "line-through"}`}>{c.name}{c.is_demo && <DemoTag className="ms-2" />}</span>
                <span className="mt-1 block"><PowerStatusLine report={reports.get(c.id)} now={now} /></span>
                <span className="mt-1 block text-xs text-muted-foreground">{c.is_available ? t("driver.available") : t("driver.busy")} · {c.power_kw} kW · {c.connector.toUpperCase()}</span>
                <span className="mt-1 block text-xs text-muted-foreground">{c.city} · {haversine(center, [Number(c.latitude), Number(c.longitude)]).toFixed(1)} km</span>
                {selected?.id === c.id && <VerifiedBadge status={c.approval_status} className="mt-1" />}
              </span>
              <span className={`shrink-0 text-end text-sm font-bold text-primary ${c.is_available ? "" : "line-through"}`}>{formatUsd(c.price_per_kwh, c.currency)}<span className="block text-[10px] font-normal text-muted-foreground">/kWh</span></span>
            </Button>
          ))}
        </div>
        <div className="shrink-0 px-4 py-3">
          {selected?.is_demo ? <div className="space-y-2"><p className="text-sm text-muted-foreground"><DemoTag className="me-2" />{t("demo_charger.note")}</p><Button variant="outline" onClick={() => void navigate({ to: "/app/chargers/$id", params: { id: selected.id } })} className="min-h-11 w-full whitespace-normal">{copy.details}<span className="truncate">· {selected.name}</span></Button></div> : <Button disabled={!selected?.is_available || reports.get(selected?.id ?? "")?.status === "no_power"} onClick={() => { if (selected) void navigate({ to: "/app/chargers/$id", params: { id: selected.id } }); }} className="min-h-11 w-full whitespace-normal"><Zap />{reports.get(selected?.id ?? "")?.status === "no_power" ? t("power.no_power") : t("driver.book")}{selected && <span className="truncate">· {selected.name}</span>}</Button>}
          <details className="mt-2 text-xs text-muted-foreground">
            <summary className="cursor-pointer py-1">{t("driver.ai_pick")} · {copy.details}</summary>
            <div className="py-2"><Button variant="outline" size="sm" disabled={rec.isPending || filtered.length === 0} onClick={() => rec.mutate()}><Sparkles />{rec.isPending ? t("driver.asking") : t("driver.run_ai")}</Button><p className="mt-2">{rec.data?.text ?? t("driver.ai_pick_reason")}</p><HowItWorks role="driver" /></div>
          </details>
        </div>
      </section>
    </div>
  );
}
