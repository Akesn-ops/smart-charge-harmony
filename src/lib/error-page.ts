import { APP_NAME } from "./brand";

const COPY = {
  en: { title: "This page didn't load", body: "Something went wrong on our side. Try again, or contact support if it keeps happening.", retry: "Try again", support: "Contact support", home: "Go home" },
  fr: { title: "Cette page ne s’est pas chargée", body: "Une erreur s’est produite de notre côté. Réessayez, ou contactez l’assistance si le problème persiste.", retry: "Réessayer", support: "Contacter l’assistance", home: "Accueil" },
  ar: { title: "تعذّر تحميل هذه الصفحة", body: "حدث خطأ من جهتنا. أعد المحاولة، أو تواصل مع الدعم إذا تكرر ذلك.", retry: "إعادة المحاولة", support: "تواصل مع الدعم", home: "الرئيسية" },
} as const;

function pickLanguage(acceptLanguage?: string | null): keyof typeof COPY {
  for (const part of (acceptLanguage ?? "").split(",")) {
    const code = part.trim().slice(0, 2).toLowerCase();
    if (code === "ar" || code === "fr" || code === "en") return code;
  }
  return "en";
}

/** Static fallback for server crashes; it cannot rely on the app bundle or locale files. */
export function renderErrorPage(acceptLanguage?: string | null): string {
  const lang = pickLanguage(acceptLanguage);
  const c = COPY[lang];
  return `<!doctype html>
<html lang="${lang}" dir="${lang === "ar" ? "rtl" : "ltr"}">
  <head>
    <meta charset="utf-8" />
    <title>${c.title} · ${APP_NAME}</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light dark" />
    <style>
      body { font: 15px/1.5 system-ui, -apple-system, sans-serif; background: #fafafa; color: #111; display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 1.5rem; }
      .card { max-width: 28rem; width: 100%; text-align: center; padding: 2rem; }
      h1 { font-size: 1.25rem; margin: 0 0 0.5rem; }
      p { color: #4b5563; margin: 0 0 1.5rem; }
      .actions { display: flex; gap: 0.5rem; justify-content: center; flex-wrap: wrap; }
      a, button { display: inline-flex; align-items: center; min-height: 44px; padding: 0.5rem 1rem; border-radius: 0.375rem; font: inherit; cursor: pointer; text-decoration: none; border: 1px solid transparent; }
      a:focus-visible, button:focus-visible { outline: 3px solid #2563eb; outline-offset: 2px; }
      .primary { background: #111; color: #fff; }
      .secondary { background: #fff; color: #111; border-color: #d1d5db; }
      @media (prefers-color-scheme: dark) {
        body { background: #0b0f14; color: #f3f4f6; }
        p { color: #c4c9d1; }
        .primary { background: #f3f4f6; color: #0b0f14; }
        .secondary { background: #111827; color: #f3f4f6; border-color: #4b5563; }
        a:focus-visible, button:focus-visible { outline-color: #93c5fd; }
      }
    </style>
  </head>
  <body>
    <main class="card" role="alert">
      <h1>${c.title}</h1>
      <p>${c.body}</p>
      <div class="actions">
        <button type="button" class="primary" onclick="location.reload()">${c.retry}</button>
        <a class="secondary" href="/support">${c.support}</a>
        <a class="secondary" href="/">${c.home}</a>
      </div>
    </main>
  </body>
</html>`;
}
