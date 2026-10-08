import { bboxString } from "./country";
/**
 * Server-only Mapbox access.
 * Token preference: a secret token (sk.) on the Mapbox connection, used through the
 * connector gateway. If the connection only holds a public token (pk.), the gateway
 * refuses with "secret_token_required" and we call Mapbox directly with the public token.
 * Adding a secret token to the connection later needs no code change.
 */
const GATEWAY_URL = "https://connector-gateway.lovable.dev/mapbox";
const APP_ORIGIN = "https://smart-charge-harmony.lovable.app";

export class MapboxError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function mapboxGet<T>(path: string, params: Record<string, string>): Promise<T> {
  const qs = new URLSearchParams(params).toString();
  const lovableKey = process.env.LOVABLE_API_KEY;
  const connKey = process.env.MAPBOX_API_KEY;

  if (lovableKey && connKey) {
    const res = await fetch(`${GATEWAY_URL}${path}?${qs}`, {
      headers: { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": connKey },
    });
    if (res.ok) return (await res.json()) as T;
    const body = await res.text();
    if (!body.includes("secret_token_required")) {
      console.error(`Mapbox gateway failed [${res.status}]: ${body}`);
      throw new MapboxError(res.status, `Mapbox request failed [${res.status}]`);
    }
  }

  const pk = process.env.MAPBOX_PUBLIC_TOKEN ?? process.env.VITE_LOVABLE_CONNECTOR_MAPBOX_PUBLIC_TOKEN;
  if (!pk) throw new MapboxError(500, "Mapbox token is not configured");
  // Referer lets a URL-restricted public token accept the request.
  const res = await fetch(`https://api.mapbox.com${path}?${qs}&access_token=${encodeURIComponent(pk)}`, {
    headers: { Referer: `${APP_ORIGIN}/` },
  });
  if (!res.ok) {
    const body = await res.text();
    console.error(`Mapbox direct failed [${res.status}]: ${body}`);
    throw new MapboxError(res.status, `Mapbox request failed [${res.status}]`);
  }
  return (await res.json()) as T;
}

/** Lebanon bounding box: minLon,minLat,maxLon,maxLat */
export const LB_BBOX = bboxString("LB");
