import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery, useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Suspense, lazy, useCallback, useEffect, useMemo, useState, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Sparkles, Zap, Clock, Route as RouteIcon, ChevronUp, LocateFixed, MapPin, SearchX, SlidersHorizontal, X } from "lucide-react";
import { MapSearch } from "@/components/MapSearch";
import { PowerStatusLine } from "@/components/PowerStatus";
import { usePowerStatuses } from "@/hooks/usePowerStatuses";
import { useLastWorked } from "@/hooks/useLastWorked";
import { LastWorkedLine } from "@/components/ChargeReport";
import { PLUGS } from "@/lib/charger-checks";
import { isPoweredNow } from "@/lib/power-status";
import { isOpenNow } from "@/lib/opening-hours";
import { OpenStatusLine } from "@/components/OpeningHours";
import { listPublicChargers } from "@/lib/chargers.functions";
import { recommendCharger } from "@/lib/ai.functions";
import { getProfile } from "@/lib/profiles.functions";
import { Input } from "@/components/ui/input";
import { ensureDemoNetwork } from "@/lib/demo.functions";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import type { MapCharger } from "@/lib/map-types";
import { MAP_CENTER, formatUsd } from "@/lib/country";
import { DemoTag } from "@/components/DemoTag";
import { useCountry } from "@/components/CountryProvider";
import { APP_NAME } from "@/lib/brand";
import { MapSkeleton } from "@/components/ListSkeleton";
import { chargersInCountry } from "@/lib/country-chargers";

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
      { title: `Explore chargers | ${APP_NAME}` },
      { name: "description", content: "Live map of EV charging points in your country with price, power and availability, plus an AI pick based on your battery and location." },
      { property: "og:title", content: `Explore chargers | ${APP_NAME}` },
      { property: "og:description", content: "Find the best EV charger near you in your country and book a slot in seconds." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => {
    return context.queryClient.ensureQueryData(chargersQuery());
  },
  pendingComponent: ExplorePending,
  component: DriverExplore,
});

function ExplorePending() {
  const { t } = useTranslation();
  return <div className="explore-screen relative w-full"><MapSkeleton label={t("driver.loading_map")} /></div>;
}


const CONNECTORS = ["all", ...PLUGS] as const;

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
  const { settings } = useCountry();
  const copy = { nearby: t("explore.nearby"), all: t("explore.all"), details: t("explore.details") };
  const [center, setCenter] = useState<[number, number]>(settings?.mapCenter ?? MAP_CENTER);
  // Map centre the driver chose (search or pan); null until they do, so the AI never uses a country default.
  const [viewCenter, setViewCenter] = useState<[number, number] | null>(null);
  useEffect(() => { if (settings) { setCenter(settings.mapCenter); setViewCenter(null); } }, [settings?.code]);
  // Phones: the list is a sheet over the map, collapsed to its header until opened.
  const [sheetOpen, setSheetOpen] = useState(false);
  // Laptops: the charger under the pointer in the side list, lifted on the map.
  const [hoveredId, setHoveredId] = useState<string>();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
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
  const { data: allChargers } = useSuspenseQuery(chargersQuery());
  // Only the account country's chargers reach the map, list, search and AI pick.
  const chargers = useMemo(() => chargersInCountry(allChargers, settings?.code), [allChargers, settings?.code]);
  const [connectorFilter, setConnectorFilter] = useState<(typeof CONNECTORS)[number]>("all");
  const [selectedId, setSelectedId] = useState<string | undefined>();
  const [poweredOnly, setPoweredOnly] = useState(false);
  const [openOnly, setOpenOnly] = useState(false);
  const { reports, now } = usePowerStatuses();
  const lastWorked = useLastWorked();
  const openIds = useMemo(() => new Set(chargers.filter((c) => isOpenNow(c.opening, new Date(now))).map((c) => c.id)), [chargers, now]);
  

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
      if (openOnly && !openIds.has(c.id)) return false;
      if (connectorFilter !== "all" && c.connector !== connectorFilter) return false;
      return true;
    }).sort((a, b) => haversine(center, [Number(a.latitude), Number(a.longitude)]) - haversine(center, [Number(b.latitude), Number(b.longitude)]));
  }, [chargers, connectorFilter, center, poweredOnly, openOnly, openIds, reports, now]);

  const mapChargers: MapCharger[] = useMemo(() => filtered.map((c) => ({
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
    closed: !openIds.has(c.id),
  })), [filtered, reports, openIds]);

  // The card shows only after the driver taps a pin or a list row.
  const selected = filtered.find((c) => c.id === selectedId);

  // A charger opens only on an explicit tap, with no competing panel.
  const selectCharger = useCallback((id: string) => { setSelectedId(id); setSheetOpen(false); setFiltersOpen(false); setAiOpen(false); }, []);
  const closeOverlays = useCallback(() => { setSelectedId(undefined); setFiltersOpen(false); setAiOpen(false); setSheetOpen(false); }, []);
  // The driver's position sorts the list by distance; the map itself already flew there.
  const onLocate = useCallback((point: [number, number]) => { setCenter(point); setViewCenter(point); }, []);
  const clearFilters = () => { setPoweredOnly(false); setOpenOnly(false); setConnectorFilter("all"); };

  const activeFilters = (poweredOnly ? 1 : 0) + (openOnly ? 1 : 0) + (connectorFilter !== "all" ? 1 : 0);

  const searchBox = <MapSearch chargers={chargers} onSelect={(result) => { setCenter([result.latitude, result.longitude]); setViewCenter([result.latitude, result.longitude]); closeOverlays(); }} />;
  const filtersButton = (
    <Button variant="outline" onClick={() => { setSelectedId(undefined); setAiOpen(false); setFiltersOpen((v) => !v); }} aria-expanded={filtersOpen} className="explore-floating relative min-h-11 gap-2 rounded-lg bg-card px-3">
      <SlidersHorizontal className="size-4 shrink-0" /><span>{t("explore.filters")}</span>
      {activeFilters > 0 && <span className="explore-filter-badge" aria-label={t("driver.filter")}>{activeFilters}</span>}
    </Button>
  );
  const tripButton = (
    <Button asChild variant="outline" className="explore-floating min-h-11 gap-2 rounded-lg bg-card px-3">
      <Link to="/app/trip"><RouteIcon className="size-4 shrink-0" /><span>{t("nav.trip")}</span></Link>
    </Button>
  );
  const filterControls = (
    <>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={poweredOnly ? "default" : "outline"} aria-pressed={poweredOnly} onClick={() => setPoweredOnly((value) => !value)} className="min-h-11 rounded-full px-4"><Zap className="size-4" />{t("power.powered_filter")}</Button>
        <Button size="sm" variant={openOnly ? "default" : "outline"} aria-pressed={openOnly} onClick={() => setOpenOnly((value) => !value)} className="min-h-11 rounded-full px-4"><Clock className="size-4" />{t("hours.open_filter")}</Button>
      </div>
      <div className="flex flex-wrap gap-2">
        {CONNECTORS.map((c) => <Button key={c} size="sm" variant={connectorFilter === c ? "default" : "outline"} aria-pressed={connectorFilter === c} onClick={() => setConnectorFilter(c)} className="min-h-11 rounded-full px-4">{c === "all" ? copy.all : t(`plugs.name_${c}`)}</Button>)}
      </div>
    </>
  );
  const aiButton = (
    <Button variant="outline" onClick={() => { setSelectedId(undefined); setFiltersOpen(false); setAiOpen((v) => !v); }} aria-expanded={aiOpen} className="min-h-11 gap-2">
      <Sparkles className="size-4" />{t("driver.ai_pick")}
    </Button>
  );
  // The list of nearby chargers, shared by the phone's List view and the laptop's side panel.
  const listBody = aiOpen ? (
    <div role="region" aria-label={t("driver.ai_pick")} className="min-h-0 flex-1 overflow-y-auto p-4 text-sm text-muted-foreground">
      <div className="mb-2 flex justify-end">
        <Button variant="ghost" size="icon" className="min-h-11 min-w-11" aria-label={t("common.close")} onClick={() => setAiOpen(false)}><X className="size-4" /></Button>
      </div>
      <AiPick chargers={filtered} viewCenter={viewCenter} />
    </div>
  ) : (
    <div className="explore-list-rows min-h-0 flex-1 overflow-y-auto overscroll-contain">
      {filtered.length === 0 && (seed.isFetching ? <div className="p-4"><Skeleton className="h-12 w-full" /></div> : (
        <div className="flex flex-col items-center gap-3 p-6 text-center" role="status">
          <SearchX className="size-5 text-muted-foreground" />
          <p className="text-sm">{chargers.length === 0 ? t("explore.none_in_country") : t("explore.no_chargers")}</p>
          {chargers.length === 0 ? <Button asChild className="min-h-11"><Link to="/become-host">{t("nav.become_host")}</Link></Button> : <Button variant="outline" className="min-h-11" onClick={clearFilters}>{t("explore.clear_filters")}</Button>}
        </div>
      ))}
      {filtered.map((c) => (
        <Button key={c.id} variant="ghost" onClick={() => selectCharger(c.id)} onMouseEnter={() => setHoveredId(c.id)} onMouseLeave={() => setHoveredId(undefined)} onFocus={() => setHoveredId(c.id)} onBlur={() => setHoveredId(undefined)} aria-pressed={selected?.id === c.id} className={`explore-charger-row h-auto min-h-24 w-full gap-3 whitespace-normal rounded-none border-b border-border px-4 py-4 text-start hover:bg-muted ${selected?.id === c.id ? "bg-secondary" : "bg-card"}`}>
          {c.photo_url ? <img src={c.photo_url} alt="" width={56} height={56} loading="lazy" decoding="async" className="size-14 shrink-0 rounded-md object-cover" /> : <span className="grid size-14 shrink-0 place-items-center rounded-md bg-muted"><Zap className="text-muted-foreground" /></span>}
          <span className="min-w-0 flex-1">
            <span className={`block break-words text-sm font-semibold ${c.is_available ? "" : "line-through"}`}>{c.name}</span>
            {c.is_demo && <DemoTag className="explore-demo mt-1" />}
            {reports.has(c.id) && <span className="mt-1 block"><PowerStatusLine report={reports.get(c.id)} now={now} timeZone={c.opening.time_zone} /></span>}
            {lastWorked.has(c.id) && <span className="mt-1 block"><LastWorkedLine at={lastWorked.get(c.id)} now={now} /></span>}
            {!openIds.has(c.id) && <span className="explore-closed mt-1 block"><OpenStatusLine opening={c.opening} now={now} /></span>}
            <span className="mt-1 block text-xs text-muted-foreground">{c.is_available ? t("driver.available") : t("driver.busy")} · {Number(c.power_kw) > 0 && <>{c.power_kw} kW · </>}{t(`plugs.name_${c.connector}`)}</span>
            <span className="mt-1 block text-xs text-muted-foreground">{c.city && <>{c.city} · </>}{haversine(center, [Number(c.latitude), Number(c.longitude)]).toFixed(1)} km</span>
          </span>
          <span className="explore-price min-w-0 self-start text-end text-base font-bold text-primary"><bdi dir="ltr" className={c.is_available ? "" : "line-through"}>{formatUsd(c.price_per_kwh, c.currency)}</bdi><span className="block text-xs font-normal text-muted-foreground">/kWh</span></span>
        </Button>
      ))}
    </div>
  );

  return (
    <div ref={screenRef} className="explore-screen relative isolate w-full overflow-hidden lg:grid lg:grid-cols-[minmax(340px,400px)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)] lg:gap-4 lg:bg-muted/40 lg:p-4">
      <h1 className="sr-only">{t("driver.explore_title")}</h1>
      {/* Laptop: a side panel with search, filters and the list, next to the map. */}
      <aside aria-label={copy.nearby} className="explore-panel hidden min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card lg:flex">
        <div className="shrink-0 space-y-3 border-b border-border p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">{copy.nearby}</h2>
            {aiButton}
          </div>
          <div className="min-w-0">{searchBox}</div>
          <div className="flex flex-wrap gap-2">{filtersButton}{tripButton}</div>
          {filtersOpen && <div className="space-y-3" role="group" aria-label={t("driver.filter")}>{filterControls}</div>}
        </div>
        {listBody}
      </aside>
      <div className="explore-map relative h-full min-h-0 overflow-hidden lg:rounded-xl lg:border lg:border-border">
        <div className="absolute inset-0">
          <Suspense fallback={<MapSkeleton label={t("driver.loading_map")} />}>
            <ChargerMap chargers={mapChargers} center={center} selectedId={selected?.id} onSelect={selectCharger} bottomPadding={80} onViewChange={setViewCenter} onMapClick={closeOverlays} locateOnOpen={settings?.bbox} onLocate={onLocate} highlightId={hoveredId} />
          </Suspense>
        </div>
        {/* Phone and tablet: search and filters float over the map. */}
        <div className="explore-search absolute inset-x-3 top-3 z-30 mx-auto max-w-2xl sm:inset-x-5 lg:hidden">
          <div className="explore-toolbar">
            <div className="explore-search-input min-w-0">{searchBox}</div>
            {filtersButton}
            {tripButton}
          </div>
          {filtersOpen && (
            <div className="explore-filter-sheet explore-floating mt-2 space-y-3 rounded-lg border border-border bg-card p-3" role="group" aria-label={t("driver.filter")}>{filterControls}</div>
          )}
        </div>
        {selected && (
          <div className="explore-card explore-floating absolute inset-x-3 z-20 rounded-lg border border-border bg-card p-3 sm:inset-x-auto sm:end-5 sm:w-80" >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="break-words text-sm font-semibold">{selected.name}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  <bdi dir="ltr" className="font-semibold text-primary">{formatUsd(selected.price_per_kwh, selected.currency)}</bdi>/kWh · {haversine(center, [Number(selected.latitude), Number(selected.longitude)]).toFixed(1)} km
                </p>
                {reports.has(selected.id) && <div className="mt-1"><PowerStatusLine report={reports.get(selected.id)} now={now} timeZone={selected.opening.time_zone} /></div>}
              </div>
              <Button variant="ghost" size="icon" className="min-h-11 min-w-11 shrink-0" aria-label={t("common.close")} onClick={() => setSelectedId(undefined)}><X className="size-4" /></Button>
            </div>
            <Button variant={selected.is_demo ? "outline" : "default"} onClick={() => void navigate({ to: "/app/chargers/$id", params: { id: selected.id } })} className="mt-2 min-h-11 w-full">{selected.is_demo ? copy.details : t("driver.book")}</Button>
          </div>
        )}
        {/* Phones and tablets: the list is a sheet over the map (Google Maps style); its header says how many chargers are near. */}
        <section aria-label={copy.nearby} className={`explore-sheet absolute inset-x-0 bottom-0 z-20 flex flex-col rounded-t-2xl border-t border-border bg-background lg:hidden ${sheetOpen ? "explore-sheet-open" : ""}`}>
          <span className="explore-sheet-grip" aria-hidden />
          <div className="flex shrink-0 items-center gap-3 px-4 pb-2 pt-3">
            {chargers.length === 0 && !seed.isFetching ? (
              <>
                <p className="min-w-0 flex-1 text-base font-semibold" role="status">{t("explore.none_in_country")}</p>
                <Button asChild className="min-h-11"><Link to="/become-host">{t("nav.become_host")}</Link></Button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => { setSelectedId(undefined); setFiltersOpen(false); setSheetOpen((v) => !v); }} aria-expanded={sheetOpen} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-start text-base font-semibold">
                  <span className="truncate">{copy.nearby}</span>
                  <span className="rounded-full bg-muted px-2 text-sm font-medium">{filtered.length}</span>
                  <ChevronUp className={`ms-auto size-5 shrink-0 transition-transform ${sheetOpen ? "rotate-180" : ""}`} aria-hidden />
                </button>
                {sheetOpen && aiButton}
              </>
            )}
          </div>
          {sheetOpen && listBody}
        </section>
      </div>
    </div>
  );
}

type PublicCharger = Awaited<ReturnType<typeof listPublicChargers>>[number];
type DeviceLocation = { status: "idle" | "asking" | "denied" } | { status: "ready"; point: [number, number] };

/** AI pick from the driver's real situation; the location lives only in this component's state. */
function AiPick({ chargers, viewCenter }: { chargers: PublicCharger[]; viewCenter: [number, number] | null }) {
  const { t, i18n } = useTranslation();
  const { settings } = useCountry();
  const profileFn = useServerFn(getProfile);
  const { data: profile, isLoading: profileLoading } = useQuery({ queryKey: ["profile"], queryFn: () => profileFn() });
  const batteryKwh = Number(profile?.vehicle_battery_kwh ?? 0);
  const [source, setSource] = useState<"map" | "device" | null>(null);
  const [device, setDevice] = useState<DeviceLocation>({ status: "idle" });
  const [percent, setPercent] = useState("");

  const askDevice = () => {
    setSource("device");
    if (device.status !== "idle") return; // ask the browser once per visit
    if (!("geolocation" in navigator)) { setDevice({ status: "denied" }); return; }
    setDevice({ status: "asking" });
    navigator.geolocation.getCurrentPosition(
      (pos) => setDevice({ status: "ready", point: [pos.coords.latitude, pos.coords.longitude] }),
      () => setDevice({ status: "denied" }),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };

  const point = source === "map" ? viewCenter : source === "device" && device.status === "ready" ? device.point : null;
  const level = Number(percent);
  const levelOk = percent.trim() !== "" && Number.isFinite(level) && level >= 0 && level <= 100;

  const recommendFn = useServerFn(recommendCharger);
  const rec = useMutation({
    mutationFn: (from: [number, number]) =>
      recommendFn({
        data: {
          latitude: from[0],
          longitude: from[1],
          locationSource: source === "device" ? "device" : "map",
          batteryPercent: level,
          preferences: `Preferred language: ${i18n.language}. Country: ${settings?.name ?? ""}.`,
          chargers: [...chargers]
            .map((c) => ({ c, d: haversine(from, [Number(c.latitude), Number(c.longitude)]) }))
            .sort((a, b) => a.d - b.d)
            .slice(0, 12)
            .map(({ c, d }) => ({
              id: c.id,
              name: c.name,
              city: c.city ?? "",
              distanceKm: d,
              power_kw: Number(c.power_kw),
              price_per_kwh: Number(c.price_per_kwh),
              currency: c.currency,
              connector: c.connector,
              is_available: c.is_available,
              rating: Number(c.rating ?? 0),
            })),
        },
      }),
  });

  const missing: string[] = [];
  if (!profileLoading && !(batteryKwh > 0)) missing.push(t("ai_pick.missing_battery"));
  if (source === "map" && !viewCenter) missing.push(t("ai_pick.missing_map"));
  if (source === "device" && device.status === "denied") missing.push(t("ai_pick.missing_device"));
  if (!source) missing.push(t("ai_pick.missing_location"));

  const result = rec.data;
  const answer =
    result?.kind === "answer" ? result.text
    : result?.kind === "missing_battery" ? t("ai_pick.missing_battery")
    : result?.kind === "no_chargers" ? t("driver.no_results")
    : result?.kind === "busy" ? t("ai_pick.busy")
    : result ? t("ai_pick.unavailable")
    : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("ai_pick.location")}>
        <Button type="button" size="sm" variant={source === "map" ? "default" : "outline"} aria-pressed={source === "map"} onClick={() => setSource("map")} className="min-h-11"><MapPin />{t("ai_pick.use_map")}</Button>
        <Button type="button" size="sm" variant={source === "device" ? "default" : "outline"} aria-pressed={source === "device"} onClick={askDevice} className="min-h-11"><LocateFixed />{device.status === "asking" ? t("ai_pick.locating") : t("ai_pick.use_device")}</Button>
      </div>
      <label className="block">
        <span className="text-xs text-muted-foreground">{t("ai_pick.charge_level")}</span>
        <Input type="number" inputMode="numeric" min={0} max={100} step={1} value={percent} onChange={(e) => setPercent(e.target.value)} placeholder="%" className="mt-1 min-h-11 w-28" dir="ltr" />
      </label>
      {missing.length > 0 && (
        <ul role="status" className="space-y-1 text-muted-foreground">
          {missing.map((m) => <li key={m}>{m}</li>)}
        </ul>
      )}
      {!(batteryKwh > 0) && !profileLoading && <Link to="/app/profile" className="inline-block text-primary underline">{t("ai_pick.open_profile")}</Link>}
      <Button variant="outline" size="sm" className="min-h-11" disabled={rec.isPending || chargers.length === 0 || !point || !levelOk || !(batteryKwh > 0)} onClick={() => { if (point) rec.mutate(point); }}><Sparkles />{rec.isPending ? t("driver.asking") : t("driver.run_ai")}</Button>
      {source && point && !levelOk && <p className="text-muted-foreground">{t("ai_pick.need_level")}</p>}
      {answer && <p role="status" className="text-foreground">{answer}</p>}
      {rec.error && <p role="alert" className="text-destructive">{t("ai_pick.unavailable")}</p>}
    </div>
  );
}
