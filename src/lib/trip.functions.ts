import { createServerFn } from "@tanstack/react-start";
import { generateText } from "ai";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createLovableAiGatewayProvider } from "./ai-gateway.server";
import { APP_NAME } from "@/lib/brand";
import { LANG_NAMES } from "@/lib/languages";
import { isPowerStale, type PowerReport } from "./power-status";
import { openState, type ChargerHours } from "./opening-hours";
import {
  CHARGE_TO_PERCENT,
  chooseStops,
  distanceToRouteKm,
  haversineKm,
  kmAlongRoute,
  scoreChargers,
  type TripCorridorCharger,
  type TripPlan,
  type TripStop,
} from "./trip";

const PointInput = z.object({
  name: z.string().min(1).max(200),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

const PlanInput = z.object({
  origin: PointInput,
  destination: PointInput,
  batteryPercent: z.number().min(5).max(100),
  consumptionKwhPer100km: z.number().min(8).max(40).optional(),
  lang: z.enum(["en", "ar", "fr", "es"]).default("ar"),
});

type LatLng = [number, number];

/** Real driving route from Mapbox Directions. Throws "route_failed" — never estimates. */
async function fetchRoute(a: LatLng, b: LatLng): Promise<{ line: LatLng[]; distanceKm: number; durationMin: number }> {
  const { mapboxGet } = await import("./mapbox.server");
  let data: { code?: string; routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[] };
  try {
    data = await mapboxGet(`/directions/v5/mapbox/driving/${a[1]},${a[0]};${b[1]},${b[0]}`, {
      overview: "full",
      geometries: "geojson",
    });
  } catch {
    throw new Error("route_failed");
  }
  const r = data.routes?.[0];
  if (data.code !== "Ok" || !r) throw new Error("route_failed");
  return {
    line: r.geometry.coordinates.map(([lon, lat]) => [lat, lon] as LatLng),
    distanceKm: r.distance / 1000,
    durationMin: r.duration / 60,
  };
}

/** Simplify a polyline to keep the DTO small (target <= 300 points). */
function simplify(line: LatLng[], max = 300): LatLng[] {
  if (line.length <= max) return line;
  const step = Math.ceil(line.length / max);
  const out: LatLng[] = [];
  for (let i = 0; i < line.length; i += step) out.push(line[i]);
  out.push(line[line.length - 1]);
  return out;
}

export const planTrip = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => PlanInput.parse(raw))
  .handler(async ({ data, context }): Promise<TripPlan> => {
    const { accountCountry } = await import("./countries.server");
    const country = await accountCountry(context.supabase, context.userId);
    const { withinCountry } = await import("./country");
    if (![data.origin, data.destination].every(p => withinCountry(p.latitude, p.longitude, country))) throw new Error("Trip points must be inside your country");
    const { data: profile } = await context.supabase
      .from("profiles")
      .select("vehicle_battery_kwh, vehicle_make, vehicle_model")
      .eq("id", context.userId)
      .single();

    const batteryKwh = Number(profile?.vehicle_battery_kwh ?? 60);
    const consumption = data.consumptionKwhPer100km ?? 18;

    const origin = data.origin;
    const destination = data.destination;

    const a: LatLng = [origin.latitude, origin.longitude];
    const b: LatLng = [destination.latitude, destination.longitude];
    const route = await fetchRoute(a, b);

    // Chargers near the route corridor (20 km).
    const { publicChargerScope, demoFilter } = await import("./public-chargers.server");
    const scope = await publicChargerScope();
    // is_demo has no browser grant, so this public read runs server-side with explicit public filters.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let chargersQuery = supabaseAdmin
      .from("chargers")
      .select("id,name,city,latitude,longitude,connector,power_kw,price_per_kwh,currency,is_available,rating")
      .eq("visibility", "public")
      .eq("approval_status", "approved")
      .eq("country", country.code);
    const hideDemo = demoFilter(scope);
    if (hideDemo) chargersQuery = chargersQuery.or(hideDemo);
    const { data: chargersRaw, error } = await chargersQuery;
    if (error) throw new Error(error.message);

    // cumulative distance per polyline point
    const cum: number[] = [0];
    for (let i = 1; i < route.line.length; i++) {
      cum.push(cum[i - 1] + haversineKm(route.line[i - 1], route.line[i]));
    }
    const totalKm = cum[cum.length - 1];

    const near: { c: NonNullable<typeof chargersRaw>[number]; detourKm: number }[] = [];
    for (const c of chargersRaw ?? []) {
      const d = distanceToRouteKm([Number(c.latitude), Number(c.longitude)], route.line);
      if (d <= 20) near.push({ c, detourKm: d });
    }
    const ids = near.map((x) => x.c.id);

    // Opening hours, closed dates and the latest power report of every charger near the route.
    const hoursById = new Map<string, ChargerHours>();
    const reportById = new Map<string, PowerReport>();
    if (ids.length) {
      const since = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
      const [hours, closures, zone, reports] = await Promise.all([
        supabaseAdmin.from("charger_hours").select("charger_id,weekday,opens,closes").in("charger_id", ids),
        supabaseAdmin.from("charger_closures").select("charger_id,closed_on").in("charger_id", ids).gte("closed_on", since),
        supabaseAdmin.from("countries").select("time_zone").eq("code", country.code).maybeSingle(),
        context.supabase.from("charger_power_status").select("charger_id,status,changed_at,reported_at").in("charger_id", ids),
      ]);
      for (const r of [hours, closures, zone, reports]) if (r.error) throw new Error(r.error.message);
      const time_zone = zone.data?.time_zone || "UTC";
      for (const id of ids) hoursById.set(id, { hours: [], closures: [], time_zone });
      for (const h of hours.data ?? []) hoursById.get(h.charger_id)?.hours.push({ weekday: h.weekday, opens: h.opens.slice(0, 5), closes: h.closes.slice(0, 5) });
      for (const c of closures.data ?? []) hoursById.get(c.charger_id)?.closures.push(c.closed_on);
      for (const r of reports.data ?? []) reportById.set(r.charger_id, r);
    }

    const nowMs = Date.now();
    const minPerKm = totalKm > 0 ? route.durationMin / totalKm : 0;
    const usableAt = (id: string, available: boolean, minutesFromNow: number) => {
      if (!available) return false;
      const report = reportById.get(id);
      if (report?.status === "no_power" && !isPowerStale(report, nowMs)) return false;
      const h = hoursById.get(id);
      return !h || openState(h, new Date(nowMs + minutesFromNow * 60_000)).kind !== "closed";
    };

    const scores = scoreChargers(
      near.map(({ c, detourKm }) => {
        const report = reportById.get(c.id);
        return {
          id: c.id,
          price_per_kwh: Number(c.price_per_kwh),
          detourKm,
          power_kw: Number(c.power_kw),
          rating: Number(c.rating ?? 0),
          power: report && report.status !== "no_power" && !isPowerStale(report, nowMs) ? ("good" as const) : ("neutral" as const),
        };
      }),
    );

    const corridor: TripCorridorCharger[] = near.map(({ c, detourKm }) => {
      const p: LatLng = [Number(c.latitude), Number(c.longitude)];
      const kmAlong = kmAlongRoute(p, route.line, cum);
      return {
        id: c.id,
        name: c.name,
        city: c.city,
        latitude: p[0],
        longitude: p[1],
        power_kw: Number(c.power_kw),
        price_per_kwh: Number(c.price_per_kwh),
        currency: c.currency,
        connector: c.connector,
        is_available: c.is_available,
        rating: Number(c.rating ?? 0),
        detourKm: Math.round(detourKm * 10) / 10,
        kmAlong: Math.round(kmAlong * 10) / 10,
        unavailable: !usableAt(c.id, c.is_available, kmAlong * minPerKm),
        score: scores.get(c.id) ?? 0,
      };
    });

    const chosen = chooseStops({
      totalKm,
      durationMin: route.durationMin,
      batteryKwh,
      consumptionKwhPer100km: consumption,
      startPercent: data.batteryPercent,
      chargers: near.map(({ c, detourKm }, i) => ({
        id: c.id,
        kmAlong: corridor[i].kmAlong,
        detourKm,
        power_kw: corridor[i].power_kw,
        price_per_kwh: corridor[i].price_per_kwh,
        score: corridor[i].score,
      })),
      usableAt: (id, minutes) => usableAt(id, corridor.find((x) => x.id === id)?.is_available ?? false, minutes),
    });
    const warnings = chosen.noCoverageKm.map((km) => `no_coverage@${Math.round(km)}`);
    const stops: TripStop[] = chosen.stops.map((s) => {
      const c = corridor.find((x) => x.id === s.id)!;
      return {
        chargerId: c.id,
        name: c.name,
        city: c.city,
        latitude: c.latitude,
        longitude: c.longitude,
        power_kw: c.power_kw,
        price_per_kwh: c.price_per_kwh,
        currency: c.currency,
        connector: c.connector,
        rating: c.rating,
        detourKm: c.detourKm,
        chargeToPercent: CHARGE_TO_PERCENT,
        kmIntoTrip: Math.round(s.kmAlong),
        reason: s.reason,
      };
    });

    // AI advice (optional; UI hides the box when null).
    let aiText: string | null = null;
    const key = process.env.LOVABLE_API_KEY;
    if (key) {
      try {
        const gateway = createLovableAiGatewayProvider(key);
        const stopList = stops.length
          ? stops
              .map(
                (s, i) =>
                  `#${i + 1} ${s.name} (${s.city ?? "?"}) — ${s.power_kw}kW, ${s.price_per_kwh} ${s.currency}/kWh, detour ${s.detourKm}km, rating ${s.rating}, charge to ${s.chargeToPercent}%`,
              )
              .join("\n")
          : "(no stops needed)";
        const langName = LANG_NAMES[data.lang];
        const { text } = await generateText({
          model: gateway("openai/gpt-5.5"),
          prompt: `You are ${APP_NAME}'s EV trip-planning assistant. A driver plans a trip from ${origin.name} to ${destination.name}: ${Math.round(route.distanceKm)} km by road, battery at ${data.batteryPercent}%, vehicle battery ${batteryKwh} kWh, consumption ${consumption} kWh/100km.

Planned charging stops:
${stopList}

Warnings: ${warnings.length ? `${warnings.length} stretch(es) without charger coverage` : "none"}.

Write a brief trip briefing in ${langName} (max 5 short sentences): confirm if the trip is feasible, comment on the chosen stops (power/price/detour trade-offs), and give one practical tip. Be concise and friendly, no bullet lists.`,
        });
        aiText = text;
      } catch {
        aiText = null;
      }
    }

    return {
      origin,
      destination,
      distanceKm: Math.round(route.distanceKm),
      durationMin: Math.round(route.durationMin),
      routeLine: simplify(route.line),
      corridorChargers: corridor,
      stops,
      warnings,
      aiText,
    };
  });

const RouteInput = z.object({
  points: z
    .array(z.object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) }))
    .min(2)
    .max(12),
});

/** Driving route through origin → stops (in order) → destination. Mapbox "driving" profile (typical, not live traffic). */
export const routeThrough = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => RouteInput.parse(raw))
  .handler(async ({ data, context }) => {
    const { accountCountry } = await import("./countries.server");
    const country = await accountCountry(context.supabase, context.userId);
    const { withinCountry } = await import("./country");
    if (!data.points.every(p => withinCountry(p.latitude, p.longitude, country))) throw new Error("Trip points must be inside your country");
    const { mapboxGet } = await import("./mapbox.server");
    const coords = data.points.map((p) => `${p.longitude},${p.latitude}`).join(";");
    let res: {
      code?: string;
      routes?: { distance: number; duration: number; legs: { distance: number; duration: number }[]; geometry: { coordinates: [number, number][] } }[];
    };
    try {
      res = await mapboxGet(`/directions/v5/mapbox/driving/${coords}`, { overview: "full", geometries: "geojson" });
    } catch {
      throw new Error("route_failed");
    }
    const r = res.routes?.[0];
    if (res.code !== "Ok" || !r) throw new Error("route_failed");
    return {
      routeLine: simplify(r.geometry.coordinates.map(([lon, lat]) => [lat, lon] as LatLng)),
      distanceKm: Math.round((r.distance / 1000) * 10) / 10,
      durationMin: Math.round(r.duration / 60),
      legs: r.legs.map((l) => ({ distanceKm: l.distance / 1000, durationMin: l.duration / 60 })),
    };
  });
