/**
 * Registers /sw.js for installability and the offline page.
 * Skipped in dev and inside the editor preview iframe so previews never serve stale assets.
 */
export function registerServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  if (!import.meta.env.PROD) return;
  let embedded = true;
  try {
    embedded = window.self !== window.top;
  } catch {
    /* cross-origin parent: treat as embedded */
  }
  if (embedded || window.location.hostname.endsWith("lovableproject.com")) return;
  const register = () =>
    void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => undefined);
  if (document.readyState === "complete") register();
  else window.addEventListener("load", register, { once: true });
}
