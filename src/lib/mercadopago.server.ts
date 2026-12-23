import { MP_API, normalizeStatus, parseSignatureHeader, signatureManifest, type MpPaymentStatus } from "@/lib/mercadopago";

/**
 * Server-only Mercado Pago access. Secrets are per country, so each region uses its own marketplace account
 * (Chile: 4Vision's). Nothing here runs until the country's secrets exist:
 *   MP_<CC>_CLIENT_ID, MP_<CC>_CLIENT_SECRET, MP_<CC>_WEBHOOK_SECRET, optional MP_<CC>_MODE=live (default test)
 *   MP_TOKEN_KEY: base64 of 32 random bytes, encrypts hosts' tokens at rest.
 */
export type MpConfig = { country: string; clientId: string; clientSecret: string; webhookSecret: string | null; live: boolean };

export function mpConfig(country: string | null | undefined): MpConfig | null {
  if (!country || !/^[A-Z]{2}$/.test(country)) return null;
  const clientId = process.env[`MP_${country}_CLIENT_ID`];
  const clientSecret = process.env[`MP_${country}_CLIENT_SECRET`];
  if (!clientId || !clientSecret || !process.env.MP_TOKEN_KEY) return null;
  return {
    country,
    clientId,
    clientSecret,
    webhookSecret: process.env[`MP_${country}_WEBHOOK_SECRET`] ?? null,
    live: process.env[`MP_${country}_MODE`] === "live",
  };
}

// ---- token encryption (AES-GCM, Web Crypto: works on Workers and Node) ----

function b64(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}
function unb64(text: string): Uint8Array<ArrayBuffer> {
  const raw = atob(text);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function tokenKey(secret = process.env.MP_TOKEN_KEY): Promise<CryptoKey> {
  if (!secret) throw new Error("Payments are not configured");
  const raw = unb64(secret);
  if (raw.length !== 32) throw new Error("Payments are not configured");
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function encryptToken(plain: string, secret?: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await tokenKey(secret), new TextEncoder().encode(plain));
  return `v1.${b64(iv)}.${b64(new Uint8Array(data))}`;
}

export async function decryptToken(sealed: string, secret?: string): Promise<string> {
  const [version, iv, data] = sealed.split(".");
  if (version !== "v1" || !iv || !data) throw new Error("Unreadable token");
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv) }, await tokenKey(secret), unb64(data));
  return new TextDecoder().decode(plain);
}

// ---- webhook signature ----

async function hmacHex(secret: string, text: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
}

function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Checks Mercado Pago's x-signature for a notification about `dataId`. */
export async function verifyWebhook(secret: string, headers: Headers, dataId: string | null): Promise<boolean> {
  const parsed = parseSignatureHeader(headers.get("x-signature"));
  if (!parsed) return false;
  const expected = await hmacHex(secret, signatureManifest(dataId, headers.get("x-request-id"), parsed.ts));
  return sameText(expected, parsed.v1.toLowerCase());
}

// ---- HTTP calls ----

async function mpFetch<T>(path: string, init: RequestInit & { token?: string } = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("content-type", "application/json");
  if (init.token) headers.set("authorization", `Bearer ${init.token}`);
  const res = await fetch(`${MP_API}${path}`, { ...init, headers });
  const body = (await res.json().catch(() => ({}))) as T & { message?: string };
  if (!res.ok) throw new Error(`Mercado Pago ${res.status}: ${body?.message ?? "request failed"}`);
  return body;
}

export type MpTokenGrant = {
  access_token: string;
  refresh_token?: string;
  public_key?: string;
  user_id: number;
  live_mode?: boolean;
  expires_in?: number;
};

export function exchangeCode(cfg: MpConfig, code: string, redirectUri: string): Promise<MpTokenGrant> {
  return mpFetch<MpTokenGrant>("/oauth/token", {
    method: "POST",
    body: JSON.stringify({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      // Test mode issues sandbox tokens, so no real money can move.
      ...(cfg.live ? {} : { test_token: true }),
    }),
  });
}

export function refreshGrant(cfg: MpConfig, refreshToken: string): Promise<MpTokenGrant> {
  return mpFetch<MpTokenGrant>("/oauth/token", {
    method: "POST",
    body: JSON.stringify({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  });
}

export type MpPreference = { id: string; init_point: string; sandbox_init_point?: string };

export function createPreference(
  sellerToken: string,
  input: { title: string; amount: number; currency: string; fee: number; reference: string; notificationUrl: string; backUrl: string },
): Promise<MpPreference> {
  return mpFetch<MpPreference>("/checkout/preferences", {
    method: "POST",
    token: sellerToken,
    body: JSON.stringify({
      items: [{ title: input.title, quantity: 1, unit_price: input.amount, currency_id: input.currency }],
      marketplace_fee: input.fee,
      external_reference: input.reference,
      notification_url: input.notificationUrl,
      back_urls: { success: input.backUrl, failure: input.backUrl, pending: input.backUrl },
      auto_return: "approved",
    }),
  });
}

export async function getPayment(sellerToken: string, paymentId: string): Promise<{ status: MpPaymentStatus; detail: string | null; reference: string | null }> {
  const p = await mpFetch<{ status?: string; status_detail?: string; external_reference?: string }>(`/v1/payments/${encodeURIComponent(paymentId)}`, { token: sellerToken });
  return { status: normalizeStatus(p.status), detail: p.status_detail ?? null, reference: p.external_reference ?? null };
}

// ---- stored seller accounts ----

/* eslint-disable @typescript-eslint/no-explicit-any */
type Db = any;

/** The host's Mercado Pago token for a country, refreshed when it is about to expire. */
export async function sellerToken(db: Db, cfg: MpConfig, userId: string): Promise<string> {
  const { data, error } = await db
    .from("mp_seller_accounts")
    .select("access_token,refresh_token,expires_at")
    .eq("user_id", userId)
    .eq("country", cfg.country)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("The host has not connected Mercado Pago");
  const expiresAt = data.expires_at ? Date.parse(data.expires_at) : Infinity;
  if (expiresAt - Date.now() > 7 * 86_400_000 || !data.refresh_token) return decryptToken(data.access_token);
  const grant = await refreshGrant(cfg, await decryptToken(data.refresh_token));
  await saveGrant(db, cfg, userId, grant);
  return grant.access_token;
}

export async function saveGrant(db: Db, cfg: MpConfig, userId: string, grant: MpTokenGrant): Promise<void> {
  const row = {
    user_id: userId,
    country: cfg.country,
    mp_user_id: grant.user_id,
    access_token: await encryptToken(grant.access_token),
    refresh_token: grant.refresh_token ? await encryptToken(grant.refresh_token) : null,
    public_key: grant.public_key ?? null,
    live_mode: grant.live_mode ?? cfg.live,
    expires_at: grant.expires_in ? new Date(Date.now() + grant.expires_in * 1000).toISOString() : null,
    updated_at: new Date().toISOString(),
  };
  const { error } = await db.from("mp_seller_accounts").upsert(row, { onConflict: "user_id,country" });
  if (error) throw new Error(error.message);
}
