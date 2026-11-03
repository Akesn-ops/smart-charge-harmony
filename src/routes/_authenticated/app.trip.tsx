import { createFileRoute } from "@tanstack/react-router";
import { serviceLang } from "@/lib/languages";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Route as RouteIcon, Sparkles, TriangleAlert, Navigation, RotateCw, ChevronUp, ChevronDown, X, Plus, ExternalLink } from "lucide-react";
import { planTrip, routeThrough } from "@/lib/trip.functions";
import { formatLbp, formatUsd, roundMoney } from "@/lib/country";
import { getProfile } from "@/lib/profiles.functions";
import type { MapCharger } from "@/lib/map-types";
import type { Place, TripPlan } from "@/lib/trip";
import PlaceSearch, { type PlaceSearchHandle } from "@/components/PlaceSearch";
import { PowerStatusLine } from "@/components/PowerStatus";
import { usePowerStatuses } from "@/hooks/usePowerStatuses";
import { APP_NAME } from "@/lib/brand";
import { clearLegacyAccountStorage, lastTripKey } from "@/lib/account-storage";
import { supabase } from "@/integrations/supabase/client";

const CHARGE_TO = 80;

type Stop = { id: string; source: "suggested" | "chosen" };

const MapboxMap = lazy(() => import("@/components/MapboxMap"));

export const Route = createFileRoute("/_authenticated/app/trip")({
  head: () => ({
    meta: [
      { title: `Plan a trip | ${APP_NAME}` },
      { name: "description", content: "Plan your EV trip in your country: AI estimates your range and recommends where to charge along the route." },
      { property: "og:title", content: `Plan a trip | ${APP_NAME}` },
      { property: "og:description", content: "Smart charging stops along your Lebanese route, based on battery, price and power." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TripPlanner,
});

function TripPlanner() {
  const { t, i18n } = useTranslation();
  const { reports, now } = usePowerStatuses();
  const [origin, setOrigin] = useState<Place | null>(null);
  const [destination, setDestination] = useState<Place | null>(null);
  const [battery, setBattery] = useState(80);
  const [consumption, setConsumption] = useState(18);
  const [showBattery, setShowBattery] = useState(false);
  const [editing, setEditing] = useState(false);
  const [showAllStops, setShowAllStops] = useState(false);

  const profileFn = useServerFn(getProfile);
  const { data: profile } = useQuery({ queryKey: ["profile"], queryFn: () => profileFn() });

  const [tripKey, setTripKey] = useState<string | null>(null);
  useEffect(() => {
    clearLegacyAccountStorage();
    void supabase.auth.getSession().then(({ data }) => {
      const id = data.session?.user.id;
      if (!id) return;
      const key = lastTripKey(id);
      setTripKey(key);
      try {
        const saved = localStorage.getItem(key);
        if (saved) {
          const parsed = JSON.parse(saved) as { origin?: Place; destination?: Place };
          if (parsed.origin?.latitude) setOrigin(parsed.origin);
          if (parsed.destination?.latitude) setDestination(parsed.destination);
        }
      } catch {
        /* ignore */
      }
    });
  }, []);

  const planFn = useServerFn(planTrip);
  const originRef = useRef<PlaceSearchHandle>(null);
  const destRef = useRef<PlaceSearchHandle>(null);
  const [fieldErr, setFieldErr] = useState<{ origin?: boolean; destination?: boolean }>({});
  const plan = useMutation({
    mutationFn: ({ origin, destination }: { origin: Place; destination: Place }) => {
      if (tripKey) {
        try { localStorage.setItem(tripKey, JSON.stringify({ origin, destination })); } catch { /* storage blocked */ }
      }
      const pt = (p: Place) => ({ name: p.name, latitude: p.latitude, longitude: p.longitude });
      return planFn({
        data: {
          origin: pt(origin),
          destination: pt(destination),
          batteryPercent: battery,
          consumptionKwhPer100km: consumption,
          lang: serviceLang(i18n.language),
        },
      });
    },
  });

  const submit = async () => {
    const o = origin ?? (await originRef.current?.resolve()) ?? null;
    const d = destination ?? (await destRef.current?.resolve()) ?? null;
    setFieldErr({ origin: !o, destination: !d });
    if (!o) return originRef.current?.focus();
    if (!d) return destRef.current?.focus();
    plan.mutate({ origin: o, destination: d });
  };

  const result: TripPlan | undefined = plan.data;
  useEffect(() => {
    setEditing(false);
    setShowAllStops(false);
  }, [result]);
  // On phones the form folds into one line once a trip is planned.
  const folded = !!result && !plan.isError && !editing;
  const mapChargers: MapCharger[] = useMemo(
    () =>
      (result?.corridorChargers ?? []).map((c) => ({
        id: c.id,
        name: c.name,
        latitude: c.latitude,
        longitude: c.longitude,
        price_per_kwh: c.price_per_kwh,
        currency: c.currency,
        power_kw: c.power_kw,
        is_available: c.is_available,
        city: c.city,
        powerReport: reports.get(c.id),
      })),
    [result, reports, now],
  );

  const [stops, setStops] = useState<Stop[]>([]);
  useEffect(() => {
    setStops((result?.stops ?? []).map((s) => ({ id: s.chargerId, source: "suggested" as const })));
  }, [result]);
  const stopIds = useMemo(() => stops.map((s) => s.id), [stops]);
  // The AI briefing describes the planned (suggested) stops only; hide it once the driver edits them.
  const stopsEdited = (result?.stops ?? []).map((s) => s.chargerId).join(",") !== stopIds.join(",");
  const byId = useMemo(() => new Map((result?.corridorChargers ?? []).map((c) => [c.id, c])), [result]);
  const toggle = useCallback(
    (id: string) =>
      setStops((prev) => (prev.some((s) => s.id === id) ? prev.filter((s) => s.id !== id) : [...prev, { id, source: "chosen" }])),
    [],
  );
  const move = (i: number, d: number) =>
    setStops((prev) => {
      const next = [...prev];
      const j = i + d;
      if (j < 0 || j >= next.length) return prev;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const routeFn = useServerFn(routeThrough);
  const waypoints = stopIds.map((id) => byId.get(id)).filter((c): c is NonNullable<typeof c> => !!c);
  const route = useQuery({
    queryKey: ["trip-route", result?.origin, result?.destination, stopIds.join(",")],
    enabled: !!result && stopIds.length > 0,
    retry: false,
    queryFn: () =>
      routeFn({
        data: {
          points: [result!.origin, ...waypoints.map((c) => ({ latitude: c.latitude, longitude: c.longitude })), result!.destination].map((p) => ({
            latitude: p.latitude,
            longitude: p.longitude,
          })),
        },
      }),
  });
  const current = stopIds.length > 0 && route.data
    ? route.data
    : { routeLine: result?.routeLine ?? [], distanceKm: result?.distanceKm ?? 0, durationMin: result?.durationMin ?? 0, legs: [] as { distanceKm: number }[] };

  // Energy per stop: arrive with what's left after the leg, charge to CHARGE_TO%.
  const batteryKwh = Number(profile?.vehicle_battery_kwh ?? 60);
  const energy = useMemo(() => {
    if (!route.data || stopIds.length === 0) return [];
    let soc = battery;
    return waypoints.map((c, i) => {
      const legKm = route.data.legs[i]?.distanceKm ?? 0;
      const arrive = Math.max(0, soc - ((legKm * consumption) / 100 / batteryKwh) * 100);
      const target = Math.max(arrive, CHARGE_TO);
      const kwh = Math.round(((target - arrive) / 100) * batteryKwh * 100) / 100;
      soc = target;
      return {
        arrive: Math.round(arrive),
        kwh,
        cost: roundMoney(kwh * c.price_per_kwh),
        minutes: c.power_kw > 0 ? Math.round((kwh / c.power_kw) * 60) : 0,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.data, battery, consumption, batteryKwh, stopIds.join(",")]);
  const totals = energy.reduce(
    (a, e) => ({ kwh: Math.round((a.kwh + e.kwh) * 100) / 100, cost: roundMoney(a.cost + e.cost), minutes: a.minutes + e.minutes }),
    { kwh: 0, cost: 0, minutes: 0 },
  );
  const others = (result?.corridorChargers ?? []).filter((c) => !stopIds.includes(c.id)).sort((a, b) => Number(a.unavailable) - Number(b.unavailable) || b.score - a.score);
  const reasonById = useMemo(() => new Map((result?.stops ?? []).map((s) => [s.chargerId, s.reason])), [result]);
  const ll = (p: { latitude: number; longitude: number }) => `${p.latitude},${p.longitude}`;
  const googleUrl = result
    ? `https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=${encodeURIComponent(ll(result.origin))}&destination=${encodeURIComponent(ll(result.destination))}${
        waypoints.length ? `&waypoints=${encodeURIComponent(waypoints.map(ll).join("|"))}` : ""
      }`
    : "#";

  const routeFailed = plan.error?.message?.includes("route_failed");

  return (
    <div className="bottom-clear flex flex-1 flex-col lg:flex-row">
      {/* Side panel */}
      <aside className="w-full border-e border-border bg-background lg:w-[420px] lg:overflow-y-auto lg:max-h-[calc(100vh-57px)]">
        <div className="border-b border-border p-4">
          <h1 className="flex items-center gap-2 font-display text-lg font-bold">
            <RouteIcon className="size-5 text-primary" /> {t("trip.title")}
          </h1>
          <p className="mt-1 hidden text-xs text-muted-foreground lg:block">{t("trip.subtitle")}</p>

          {folded && origin && destination && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="mt-3 flex w-full items-center justify-between gap-3 rounded-2xl border border-border bg-card px-3 py-2 text-start text-sm lg:hidden"
            >
              <span className="min-w-0 truncate font-semibold" dir="auto">{origin.name} → {destination.name}</span>
              <span className="shrink-0 font-semibold text-primary">· {t("trip.edit")}</span>
            </button>
          )}

          <div className={`mt-4 space-y-3 ${folded && origin && destination ? "hidden lg:block lg:space-y-3" : ""}`}>
            <PlaceSearch
              label={t("trip.origin")}
              placeholder={t("trip.origin_ph")}
              ref={originRef}
              value={origin}
              onChange={(p) => {
                setOrigin(p);
                if (p) setFieldErr((f) => ({ ...f, origin: false }));
              }}
              error={fieldErr.origin ? t("trip.place_not_found") : undefined}
              allowLocate
            />
            <PlaceSearch
              label={t("trip.destination")}
              placeholder={t("trip.destination_ph")}
              ref={destRef}
              value={destination}
              onChange={(p) => {
                setDestination(p);
                if (p) setFieldErr((f) => ({ ...f, destination: false }));
              }}
              error={fieldErr.destination ? t("trip.place_not_found") : undefined}
              near={origin ? [origin.latitude, origin.longitude] : undefined}
            />
            <button
              type="button"
              onClick={() => setShowBattery((v) => !v)}
              aria-expanded={showBattery}
              className="text-start text-xs text-muted-foreground"
            >
              <span dir="ltr">{t("trip.battery_line", { pct: battery, kwh: consumption })}</span>{" "}
              <span className="font-semibold text-primary">— {t("trip.change")}</span>
            </button>
            {showBattery && (
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-semibold text-muted-foreground">{t("trip.battery")}</span>
                  <input
                    type="number"
                    min={5}
                    max={100}
                    value={battery}
                    onChange={(e) => setBattery(Math.max(5, Math.min(100, Number(e.target.value))))}
                    className="mt-1 w-full rounded-2xl border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-muted-foreground">{t("trip.consumption")}</span>
                  <input
                    type="number"
                    min={8}
                    max={40}
                    value={consumption}
                    onChange={(e) => setConsumption(Math.max(8, Math.min(40, Number(e.target.value))))}
                    className="mt-1 w-full rounded-2xl border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                </label>
              </div>
            )}
            <button
              onClick={() => void submit()}
              disabled={plan.isPending}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Navigation className="size-4" strokeWidth={3} />
              {plan.isPending ? t("trip.planning") : t("trip.plan")}
            </button>
            {plan.isError && (
              <div role="alert" className="rounded-2xl border border-destructive/50 bg-destructive/15 p-3 text-xs text-destructive">
                <p>{routeFailed ? t("trip.error_route") : t("trip.error_plan")}</p>
                <button
                  type="button"
                  onClick={() => void submit()}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-xl border border-destructive/50 px-3 py-1.5 font-semibold hover:bg-destructive/10"
                >
                  <RotateCw className="size-3.5" /> {t("trip.retry")}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Results */}
        {result && !plan.isError && (
          <div className="p-4">
            <p className="text-sm font-semibold" dir="auto">
              <span dir="ltr">
                {current.distanceKm} km · {fmtMin(current.durationMin)}
                {" · "}
                {stops.length === 0 ? t("trip.stops_none") : stops.length === 1 ? t("trip.stop_one") : t("trip.stop_many", { count: stops.length })}
                {route.data && stops.length > 0 && ` · ${formatUsd(totals.cost)}`}
              </span>
              {route.data && stops.length > 0 && formatLbp(totals.cost) && (
                <span className="ms-1 text-xs font-normal text-muted-foreground" dir="ltr">{formatLbp(totals.cost)}</span>
              )}
            </p>
            <p className="mt-1 hidden text-[11px] text-muted-foreground lg:block">{t("trip.duration_note")}</p>
            {stops.length > 0 && route.data && (
              <p className="mt-1 hidden text-xs font-semibold text-primary lg:block" dir="auto">
                {t("trip.detour_total")}: <span dir="ltr">{fmtDelta(current.distanceKm - result.distanceKm, " km")}, {fmtDelta(current.durationMin - result.durationMin, " min")}</span>
              </p>
            )}
            {route.isFetching && <p className="mt-1 text-xs text-muted-foreground">{t("trip.updating")}</p>}
            {route.isError && (
              <div role="alert" className="mt-2 rounded-2xl border border-destructive/50 bg-destructive/15 p-3 text-xs text-destructive">
                <p>{t("trip.error_route")}</p>
                <button type="button" onClick={() => route.refetch()} className="mt-2 inline-flex items-center gap-1.5 rounded-xl border border-destructive/50 px-3 py-1.5 font-semibold">
                  <RotateCw className="size-3.5" /> {t("trip.retry")}
                </button>
              </div>
            )}

            {result.aiText && !stopsEdited && (
              <div className="mt-3 rounded-2xl bg-primary p-3">
                <p className="flex items-start gap-2 text-sm font-semibold text-primary-foreground">
                  <Sparkles className="mt-0.5 size-4 shrink-0" /> <span>{shortAdvice(result.aiText)}</span>
                </p>
                <p className="mt-2 hidden text-[10px] font-semibold text-primary-foreground/80 lg:block">{t("trip.ai_direct_note")}</p>
              </div>
            )}

            {result.warnings.length > 0 && (
              <div className="mt-3 space-y-2">
                {result.warnings.map((w) => (
                  <div key={w} className="flex items-start gap-2 rounded-2xl border border-warning/50 bg-warning/15 p-3 text-xs text-warning">
                    <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                    {t("trip.no_coverage", { km: w.split("@")[1] })}
                  </div>
                ))}
              </div>
            )}

            {stops.length === 0 && (
              <p className={`mt-3 text-xs text-muted-foreground ${result.warnings.length === 0 && result.stops.length === 0 ? "hidden lg:block" : ""}`}>
                {result.warnings.length === 0 && result.stops.length === 0 ? t("trip.no_stops") + " " : ""}
                {t("trip.tap_to_add")}
              </p>
            )}
            <div className="mt-3 space-y-2">
              {stops.map((s, i) => {
                const c = byId.get(s.id);
                const e = energy[i];
                if (!c) return null;
                const report = reports.get(c.id);
                return (
                  <div key={s.id} className="rounded-2xl border border-border bg-card p-3">
                    <div className="flex items-center gap-3">
                      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold">{c.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {c.city} · <span dir="ltr">{e ? formatUsd(e.cost) : `${formatUsd(c.price_per_kwh)}/kWh`}</span>
                          <span className="hidden lg:inline" dir="ltr"> · {c.power_kw} kW · {formatUsd(c.price_per_kwh)}/kWh</span>
                        </div>
                        {report && <PowerStatusLine report={report} now={now} />}
                        {s.source === "suggested" && reasonById.get(s.id) && (
                          <p className="mt-0.5 hidden text-[11px] text-muted-foreground lg:block">{t(`trip.reason_${reasonById.get(s.id)}`)}</p>
                        )}
                      </div>
                      <div className="flex shrink-0 gap-1">
                        {stops.length > 1 && (
                          <>
                            <IconBtn label={t("trip.move_up")} disabled={i === 0} onClick={() => move(i, -1)}><ChevronUp className="size-4" /></IconBtn>
                            <IconBtn label={t("trip.move_down")} disabled={i === stops.length - 1} onClick={() => move(i, 1)}><ChevronDown className="size-4" /></IconBtn>
                          </>
                        )}
                        <IconBtn label={t("trip.remove")} onClick={() => toggle(s.id)}><X className="size-4" /></IconBtn>
                      </div>
                    </div>
                    {e && (
                      <div className="mt-2 hidden grid-cols-3 gap-2 lg:grid">
                        <MiniMetric label={t("trip.energy")} value={`${e.kwh.toFixed(2)} kWh`} />
                        <MiniMetric label={t("trip.cost")} value={formatUsd(e.cost)} sub={formatLbp(e.cost)} />
                        <MiniMetric label={t("trip.charge_time")} value={`${e.minutes} min`} />
                      </div>
                    )}
                    {e && <p className="mt-1.5 hidden text-[10px] text-muted-foreground lg:block">{t("trip.arrive_charge", { from: e.arrive, to: CHARGE_TO })}</p>}
                  </div>
                );
              })}
            </div>

            {stops.length > 0 && (
              <div className="mt-4 hidden rounded-2xl border border-border bg-surface p-3 lg:block">
                <div className="text-xs font-semibold text-muted-foreground">{t("trip.total")}</div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <MiniMetric label={t("trip.energy")} value={`${totals.kwh.toFixed(2)} kWh`} />
                  <MiniMetric label={t("trip.cost")} value={formatUsd(totals.cost)} sub={formatLbp(totals.cost)} />
                  <MiniMetric label={t("trip.charge_time")} value={fmtMin(totals.minutes)} />
                  <MiniMetric label={t("trip.drive_time")} value={fmtMin(current.durationMin)} />
                </div>
                <p className="mt-2 text-sm font-semibold" dir="auto">
                  {t("trip.door_to_door")}: <span dir="ltr">{fmtMin(current.durationMin + totals.minutes)}</span>
                </p>
                <p className="mt-1 text-[10px] text-muted-foreground">{t("trip.time_estimate_note")}</p>
              </div>
            )}

            <a
              href={googleUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 font-semibold text-primary-foreground hover:bg-primary/90"
            >
              <ExternalLink className="size-4" /> {t("trip.open_google")}
            </a>

            {others.length > 0 && (
              <>
                <h2 className="mt-5 text-xs font-semibold text-muted-foreground">{t("trip.add_stop")}</h2>
                <div className="mt-2 space-y-2">
                  {others.map((c, i) => {
                    const report = reports.get(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => toggle(c.id)}
                        className={`w-full items-center gap-3 rounded-2xl border border-border bg-card p-3 text-start hover:border-primary ${c.unavailable ? "hidden opacity-50 lg:flex" : i >= 3 && !showAllStops ? "hidden lg:flex" : "flex"}`}
                      >
                        <Plus className="size-4 shrink-0 text-primary" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm">
                            <span className="font-semibold">{c.name}</span>
                            <span className="text-muted-foreground" dir="ltr"> · {c.city} · {formatUsd(c.price_per_kwh)}/kWh</span>
                          </div>
                          {report && <div className="hidden lg:block"><PowerStatusLine report={report} now={now} /></div>}
                        </div>
                      </button>
                    );
                  })}
                  {others.filter((c) => !c.unavailable).length > 3 && !showAllStops && (
                    <button
                      type="button"
                      onClick={() => setShowAllStops(true)}
                      className="w-full rounded-2xl border border-border py-2 text-sm font-semibold text-primary lg:hidden"
                    >
                      {t("trip.show_all", { count: others.filter((c) => !c.unavailable).length })}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </aside>

      {/* Map */}
      <section className="relative order-first h-[62dvh] min-h-[360px] w-full shrink-0 lg:order-none lg:h-[calc(100vh-57px)] lg:flex-1">
        <Suspense
          fallback={
            <div className="grid h-full place-items-center bg-surface text-xs text-primary">
              {t("driver.loading_map")}
            </div>
          }
        >
          <MapboxMap
            chargers={mapChargers}
            routeLine={plan.isError ? undefined : current.routeLine}
            start={origin}
            end={destination}
            onSelect={toggle}
            stopIds={stopIds}
          />
        </Suspense>
      </section>
    </div>
  );
}

/** Keep the AI advice to its first two sentences. */
function shortAdvice(text: string) {
  // Only break at . ! ? ؟ followed by a space and a letter, never inside a number like 10.6.
  const sentences = text.trim().match(/[\s\S]+?[.!?؟](?=\s+\p{L})|[\s\S]+$/gu) ?? [text];
  return sentences.slice(0, 2).join(" ").trim();
}

function fmtMin(m: number) {
  const r = Math.round(m);
  return r >= 60 ? `${Math.floor(r / 60)}h ${r % 60}m` : `${r} min`;
}

function fmtDelta(n: number, unit: string) {
  const v = unit.includes("km") ? Math.round(n * 10) / 10 : Math.round(n);
  return `${v >= 0 ? "+" : "−"}${Math.abs(v)}${unit}`;
}

function IconBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled} className="grid size-11 place-items-center rounded-lg border border-border hover:bg-muted disabled:opacity-30">
      {children}
    </button>
  );
}

function MiniMetric({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg border border-border bg-background p-2">
      <div className="text-[10px] text-muted-foreground">{label}</div>
      <div className="mt-0.5 text-sm font-semibold" dir="ltr">{value}</div>
      {sub && <div className="text-[9px] text-muted-foreground" dir="ltr">{sub}</div>}
    </div>
  );
}
