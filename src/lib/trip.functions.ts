import { createServerFn } from "@tanstack/react-start";
import { generateText } from "ai";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createLovableAiGatewayProvider } from "./ai-gateway.server";
import { APP_NAME } from "@/lib/brand";
import {
  distanceToRouteKm,
  haversineKm,
  rangeKm,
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
  lang: z.enum(["en", "ar", "fr"]).default("ar"),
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

function scoreCharger(c: TripCorridorCharger, detourKm: number) {
  // Higher power, higher rating, lower price and lower detour = better.
  return c.power_kw * 0.5 + (c.rating ?? 0) * 8 - detourKm * 2 - Math.min(c.price_per_kwh, 500) * 0.01;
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

    const corridor: TripCorridorCharger[] = [];
    for (const c of chargersRaw ?? []) {
      const p: LatLng = [Number(c.latitude), Number(c.longitude)];
      const d = distanceToRouteKm(p, route.line);
      if (d <= 20) {
        corridor.push({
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
        });
      }
    }

    // Walk the route; when range runs out, pick the best charger nearby.
    const stops: TripStop[] = [];
    const warnings: string[] = [];
    const usedIds = new Set<string>();

    // cumulative distance per polyline point
    const cum: number[] = [0];
    for (let i = 1; i < route.line.length; i++) {
      cum.push(cum[i - 1] + haversineKm(route.line[i - 1], route.line[i]));
    }
    const totalKm = cum[cum.length - 1];

    let remainingRange = rangeKm(batteryKwh, data.batteryPercent, consumption);
    let traveled = 0;
    const fullRange = rangeKm(batteryKwh, 100, consumption);
    const chargeTo = 80;
    const rangeAfterCharge = rangeKm(batteryKwh, chargeTo, consumption);

    for (let i = 1; i < route.line.length; i++) {
      const segKm = cum[i] - cum[i - 1];
      if (segKm > remainingRange) {
        // Need a stop around the previous point.
        const point = route.line[i - 1];
        const candidates = corridor
          .filter((c) => !usedIds.has(c.id))
          .map((c) => ({ c, d: haversineKm(point, [c.latitude, c.longitude]) }))
          .filter((x) => x.d <= 15)
          .sort((x, y) => scoreCharger(y.c, y.d) - scoreCharger(x.c, x.d));

        const kmIntoTrip = cum[i - 1];
        if (!candidates.length) {
          warnings.push(`no_coverage@${Math.round(kmIntoTrip)}`);
          // Assume the driver limps on at reduced speed; reset range so we don't warn every segment.
          remainingRange = fullRange * 0.5;
          traveled = cum[i - 1];
          continue;
        }
        const best = candidates[0];
        usedIds.add(best.c.id);
        stops.push({
          chargerId: best.c.id,
          name: best.c.name,
          city: best.c.city,
          latitude: best.c.latitude,
          longitude: best.c.longitude,
          power_kw: best.c.power_kw,
          price_per_kwh: best.c.price_per_kwh,
          currency: best.c.currency,
          connector: best.c.connector,
          rating: best.c.rating,
          detourKm: Math.round(best.d * 10) / 10,
          chargeToPercent: chargeTo,
          kmIntoTrip: Math.round(kmIntoTrip),
        });
        traveled = cum[i - 1];
        remainingRange = rangeAfterCharge + segKm;
      }
      remainingRange -= segKm;
    }
    void traveled;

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
        const langName = data.lang === "ar" ? "Arabic" : data.lang === "fr" ? "French" : "English";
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
