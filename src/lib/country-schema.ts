import { z } from "zod";

export const CountrySchema = z.object({
  code: z.string().regex(/^[A-Z]{2}$/),
  names: z.record(z.string(), z.string()),
  is_open: z.boolean(),
  wallet_enabled: z.boolean().default(false),
  languages: z.array(z.enum(["ar", "en", "fr", "es"])).min(1),
  default_language: z.enum(["ar", "en", "fr", "es"]),
  currency: z.string().regex(/^[A-Z]{3}$/),
  payment_methods: z.array(z.string().max(60)).max(20),
  map_center: z.tuple([z.number().min(-90).max(90), z.number().min(-180).max(180)]),
  map_zoom: z.number().min(0).max(20),
  search_bbox: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  mapbox_country_filter: z.string().regex(/^[a-z]{2}(,[a-z]{2})*$/),
  support_whatsapp: z.string().regex(/^\d{6,15}$|^$/),
  // Support inbox for the country (SUP-01); missing until that column exists.
  support_email: z.string().max(254).optional(),
  secondary_currency: z.object({ code: z.string(), ratePerPrimary: z.number().positive() }).nullable(),
  cities: z.array(z.object({ name: z.string(), coords: z.tuple([z.number(), z.number()]) })),
  platform_fee_rate: z.number().min(0).max(1),
  avg_price_per_kwh: z.number().min(0),
  demo_hide_threshold: z.number().int().min(0).max(10000).optional(),
  demo_hidden: z.boolean().optional(),
  // IANA zone for opening hours and report times; anonymous catalog rows may omit it.
  time_zone: z.string().min(1).max(64).optional(),
}).refine(c => c.languages.includes(c.default_language), "Default language must be offered")
  .refine(c => c.search_bbox[0] < c.search_bbox[2] && c.search_bbox[1] < c.search_bbox[3], "Invalid search bounding box");
export type CountryRecord = z.infer<typeof CountrySchema>;