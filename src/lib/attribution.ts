// First-touch campaign attribution kept in this browser until the visitor has an account.
// Only utm_source / utm_medium / utm_campaign / ref from the URL are kept; no other tracking.

const KEY = "signup-attribution:v1";

export const REF_CODE_RE = /^[a-z0-9]{6,12}$/;
export const UTM_MAX = 100;
export const PATH_MAX = 200;

export type StoredAttribution = {
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  ref_code: string | null;
  landing_path: string;
  first_seen_at: string;
};

const clean = (v: string | null) => {
  const s = v?.trim().slice(0, UTM_MAX);
  return s ? s : null;
};

/** Stores the first campaign touch from the current URL; a stored touch is never replaced. */
export function captureAttribution() {
  try {
    if (localStorage.getItem(KEY)) return;
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref")?.trim().toLowerCase() ?? "";
    const touch: StoredAttribution = {
      utm_source: clean(params.get("utm_source")),
      utm_medium: clean(params.get("utm_medium")),
      utm_campaign: clean(params.get("utm_campaign")),
      ref_code: REF_CODE_RE.test(ref) ? ref : null,
      landing_path: window.location.pathname.slice(0, PATH_MAX) || "/",
      first_seen_at: new Date().toISOString(),
    };
    if (!touch.utm_source && !touch.utm_medium && !touch.utm_campaign && !touch.ref_code) return;
    localStorage.setItem(KEY, JSON.stringify(touch));
  } catch {
    // Storage blocked or unavailable: attribution is optional.
  }
}

export function readAttribution(): StoredAttribution | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<StoredAttribution>;
    const seen = typeof v?.first_seen_at === "string" ? Date.parse(v.first_seen_at) : NaN;
    if (!Number.isFinite(seen)) {
      localStorage.removeItem(KEY);
      return null;
    }
    const str = (x: unknown, max: number) => (typeof x === "string" && x ? x.slice(0, max) : null);
    return {
      utm_source: str(v.utm_source, UTM_MAX),
      utm_medium: str(v.utm_medium, UTM_MAX),
      utm_campaign: str(v.utm_campaign, UTM_MAX),
      ref_code: str(v.ref_code, 12),
      landing_path: str(v.landing_path, PATH_MAX) ?? "/",
      first_seen_at: new Date(seen).toISOString(),
    };
  } catch {
    return null;
  }
}

export function clearAttribution() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
