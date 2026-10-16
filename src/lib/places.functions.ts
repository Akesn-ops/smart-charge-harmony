import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Place } from "./trip";

type V6Feature = {
  properties: { mapbox_id?: string; name?: string; full_address?: string; place_formatted?: string; coordinates: { latitude: number; longitude: number } };
};

function toPlace(f: V6Feature): Place {
  const p = f.properties;
  return {
    id: p.mapbox_id ?? `${p.coordinates.latitude},${p.coordinates.longitude}`,
    name: p.name ?? p.full_address ?? "",
    detail: p.place_formatted ?? p.full_address ?? "",
    latitude: p.coordinates.latitude,
    longitude: p.coordinates.longitude,
  };
}

export const searchPlaces = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    z
      .object({
        q: z.string().trim().min(2).max(120),
        lang: z.enum(["en", "ar", "fr", "es"]).default("ar"),
        near: z.tuple([z.number(), z.number()]).optional(),
        scope: z.enum(["home", "all"]).default("home"),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }): Promise<Place[]> => {
    const { accountCountry } = await import("./countries.server");
    const country = await accountCountry(context.supabase, context.userId);
    const { mapboxGet } = await import("./mapbox.server");
    const params: Record<string, string> = {
      q: data.q,
      country: country.mapboxCountryFilter,
      bbox: country.bbox.join(","),
      autocomplete: "true",
      limit: "6",
      language: country.languages.includes(data.lang) ? data.lang : country.defaultLanguage,
    };
    if (data.scope === "all") {
      // Every covered country: combine the open countries' Mapbox filters server-side.
      const { data: open, error } = await context.supabase.from("countries").select("mapbox_country_filter").eq("is_open", true);
      if (error) throw new Error(error.message);
      params.country = [...new Set((open ?? []).flatMap((c) => c.mapbox_country_filter.split(",")).filter((c) => /^[a-z]{2}$/.test(c)))].join(",") || country.mapboxCountryFilter;
      params.language = data.lang;
      delete params.bbox;
    }
    if (data.near) params.proximity = `${data.near[1]},${data.near[0]}`;
    const res = await mapboxGet<{ features: V6Feature[] }>("/search/geocode/v6/forward", params);
    return (res.features ?? []).map(toPlace);
  });

export const reversePlace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    z.object({ latitude: z.number(), longitude: z.number(), lang: z.enum(["en", "ar", "fr", "es"]).default("ar") }).parse(raw),
  )
  .handler(async ({ data, context }): Promise<Place | null> => {
    const { accountCountry } = await import("./countries.server");
    const country = await accountCountry(context.supabase, context.userId);
    const { withinCountry } = await import("./country");
    if (!withinCountry(data.latitude, data.longitude, country)) throw new Error("Position is outside your country");
    const { mapboxGet } = await import("./mapbox.server");
    const res = await mapboxGet<{ features: V6Feature[] }>("/search/geocode/v6/reverse", {
      longitude: String(data.longitude),
      latitude: String(data.latitude),
      country: country.mapboxCountryFilter,
      limit: "1",
      language: country.languages.includes(data.lang) ? data.lang : country.defaultLanguage,
    });
    const f = res.features?.[0];
    if (!f) return null;
    // Keep the exact device position, only borrow the readable name.
    return { ...toPlace(f), latitude: data.latitude, longitude: data.longitude };
  });
