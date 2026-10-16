import { z } from "zod";

/** Stable statuses shared by the admin screen and server validation (match the table check). */
export const HOST_LEAD_STATUSES = ["new", "contacted", "visit_planned", "signed_up", "declined"] as const;
export type HostLeadStatus = (typeof HOST_LEAD_STATUSES)[number];

export const PHONE_DB_RE = /^\+?[0-9 ]{6,20}$/;
export const LEADS_PER_PHONE_PER_DAY = 3;

/** Keeps digits and a leading plus; spaces, dashes, dots and brackets typed by people are dropped. */
export function normalisePhone(value: string) {
  const trimmed = value.trim().replace(/^00/, "+");
  const digits = trimmed.replace(/\D/g, "");
  return (trimmed.startsWith("+") ? "+" : "") + digits;
}

const optionalText = (max: number) =>
  z.preprocess(v => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(max).optional());

/** Same limits as public.host_leads. The honeypot is checked by the server, not rejected here. */
export const HostLeadInput = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().transform(normalisePhone).refine(v => PHONE_DB_RE.test(v), "Invalid phone"),
  email: z.preprocess(v => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().toLowerCase().email().max(120).optional()),
  country: z.string().regex(/^[A-Z]{2}$/),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  place_note: optionalText(200),
  has_charger: z.boolean(),
  charger_details: optionalText(200),
  message: optionalText(1000),
  consent: z.literal(true),
  language: z.string().regex(/^[a-z]{2}$/).optional(),
  utm_source: optionalText(100),
  utm_medium: optionalText(100),
  utm_campaign: optionalText(100),
  ref_code: z.preprocess(v => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().regex(/^[a-z0-9]{6,12}$/).optional()),
  website: z.string().max(200).optional(),
}).refine(d => (d.latitude === undefined) === (d.longitude === undefined), "Pin needs both coordinates");
export type HostLeadInputType = z.input<typeof HostLeadInput>;

/** Escapes one CSV cell and neutralises spreadsheet formulas. */
export function csvCell(value: unknown) {
  let s = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: Record<string, unknown>[], columns: string[]) {
  return [columns.join(","), ...rows.map(r => columns.map(c => csvCell(r[c])).join(","))].join("\r\n");
}
