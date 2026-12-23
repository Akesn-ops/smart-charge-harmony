/**
 * Mercado Pago marketplace (Split de Pagos 1:1) helpers that run anywhere (browser, server, tests).
 * Server-only parts (secrets, tokens, HTTP calls) live in mercadopago.server.ts.
 *
 * Model: each host connects their own Mercado Pago account to Wasla (OAuth). A charge is created with the
 * host's token, so the driver pays the host directly; Mercado Pago keeps its own fee from the host's share
 * and deposits Wasla's commission (`marketplace_fee`) in the marketplace account of that country.
 * Wasla never holds the host's money.
 */

/** Mercado Pago's OAuth sign-in site per country. Provider knowledge, not Wasla configuration. */
export const MP_AUTH_HOSTS: Readonly<Record<string, string>> = {
  AR: "auth.mercadopago.com.ar",
  BR: "auth.mercadopago.com.br",
  CL: "auth.mercadopago.cl",
  CO: "auth.mercadopago.com.co",
  MX: "auth.mercadopago.com.mx",
  PE: "auth.mercadopago.com.pe",
  UY: "auth.mercadopago.com.uy",
};

export const MP_API = "https://api.mercadopago.com";

/** Where Mercado Pago sends the host back after they authorise Wasla. Must be registered in the MP app. */
export const MP_OAUTH_CALLBACK_PATH = "/api/mp/oauth-callback";
/** Where Mercado Pago posts payment notifications. Must be set in the MP app's webhook settings. */
export const MP_WEBHOOK_PATH = "/api/mp/webhook";

export function mpSupportsCountry(country: string | null | undefined): boolean {
  return !!country && country in MP_AUTH_HOSTS;
}

export function buildAuthorizationUrl(input: { country: string; clientId: string; state: string; redirectUri: string }): string {
  const host = MP_AUTH_HOSTS[input.country];
  if (!host) throw new Error("Mercado Pago is not available in this country");
  const url = new URL(`https://${host}/authorization`);
  url.searchParams.set("client_id", input.clientId);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("platform_id", "mp");
  url.searchParams.set("state", input.state);
  url.searchParams.set("redirect_uri", input.redirectUri);
  return url.toString();
}

/** Wasla's commission for one charge, in the currency's smallest step (whole pesos for CLP). */
export function marketplaceFee(amount: number, rate: number, step = 1): number {
  if (!(amount > 0) || !(rate > 0)) return 0;
  const fee = Math.round((amount * rate) / step) * step;
  // Never take the whole amount: the host must always receive something.
  return Math.min(fee, Math.max(0, amount - step));
}

/** Parses Mercado Pago's `x-signature` header: "ts=1704908010,v1=618c85...". */
export function parseSignatureHeader(header: string | null | undefined): { ts: string; v1: string } | null {
  if (!header) return null;
  let ts = "";
  let v1 = "";
  for (const part of header.split(",")) {
    const [key, ...rest] = part.split("=");
    const value = rest.join("=").trim();
    if (key?.trim() === "ts") ts = value;
    if (key?.trim() === "v1") v1 = value;
  }
  return ts && v1 ? { ts, v1 } : null;
}

/** The text Mercado Pago signs: "id:{data.id};request-id:{x-request-id};ts:{ts};" (parts without a value are left out). */
export function signatureManifest(dataId: string | null, requestId: string | null, ts: string): string {
  let manifest = "";
  if (dataId) manifest += `id:${/^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId};`;
  if (requestId) manifest += `request-id:${requestId};`;
  manifest += `ts:${ts};`;
  return manifest;
}

/** Payment states we keep, mapped from Mercado Pago's `status`. */
export type MpPaymentStatus = "created" | "pending" | "approved" | "rejected" | "refunded" | "cancelled";

export function normalizeStatus(status: string | null | undefined): MpPaymentStatus {
  switch (status) {
    case "approved":
    case "authorized":
      return "approved";
    case "rejected":
      return "rejected";
    case "refunded":
    case "charged_back":
      return "refunded";
    case "cancelled":
      return "cancelled";
    case "pending":
    case "in_process":
    case "in_mediation":
      return "pending";
    default:
      return "created";
  }
}
