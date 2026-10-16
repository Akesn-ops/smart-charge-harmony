import { APP_NAME } from "./brand";

const COPY = {
  en: { title: "This page didn't load", body: "Something went wrong on our side. Try again, or contact support if it keeps happening.", retry: "Try again", support: "Contact support", home: "Go home" },
  fr: { title: "Cette page ne s’est pas chargée", body: "Une erreur s’est produite de notre côté. Réessayez, ou contactez l’assistance si le problème persiste.", retry: "Réessayer", support: "Contacter l’assistance", home: "Accueil" },
  es: { title: "Esta página no se cargó", body: "Algo salió mal de nuestro lado. Inténtalo de nuevo o contacta a soporte si sigue ocurriendo.", retry: "Reintentar", support: "Contactar a soporte", home: "Ir al inicio" },
  ar: { title: "تعذّر تحميل هذه الصفحة", body: "حدث خطأ من جهتنا. أعد المحاولة، أو تواصل مع الدعم إذا تكرر ذلك.", retry: "إعادة المحاولة", support: "تواصل مع الدعم", home: "الرئيسية" },
} as const;

function pickLanguage(acceptLanguage?: string | null): keyof typeof COPY {
  for (const part of (acceptLanguage ?? "").split(",")) {
    const code = part.trim().slice(0, 2).toLowerCase();
    if (code === "ar" || code === "fr" || code === "en" || code === "es") return code;
  }
  return "en";
}

/* Brand palette mirrors the opening page: brand cyan on light, deep charcoal
   with cyan accents in dark mode. Buttons stack full width on phones. */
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
      body { font: 15px/1.5 system-ui, -apple-system, sans-serif; background: #6BFFFF; color: #262626; display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 1.5rem; }
      .card { max-width: 26rem; width: 100%; text-align: center; padding: 1rem 0; }
      h1 { font-size: 1.5rem; line-height: 1.25; margin: 0 0 0.75rem; }
      p { color: rgba(38, 38, 38, 0.78); margin: 0 0 2rem; }
      .actions { display: flex; flex-direction: column; gap: 0.75rem; }
      a, button { display: inline-flex; align-items: center; justify-content: center; width: 100%; min-height: 48px; padding: 0.75rem 1rem; border-radius: 12px; font: inherit; font-weight: 700; cursor: pointer; text-decoration: none; border: 1px solid transparent; box-sizing: border-box; }
      a:focus-visible, button:focus-visible { outline: 3px solid #262626; outline-offset: 2px; }
      .primary { background: #262626; color: #FFFFFF; }
      .secondary { background: rgba(255, 255, 255, 0.6); color: #262626; border-color: rgba(38, 38, 38, 0.35); }
      @media (min-width: 480px) {
        .actions { flex-direction: row; justify-content: center; }
        a, button { width: auto; }
      }
      @media (prefers-color-scheme: dark) {
        body { background: #1C1C1C; color: #FFFFFF; }
        h1 { color: #6BFFFF; }
        p { color: rgba(255, 255, 255, 0.72); }
        a:focus-visible, button:focus-visible { outline-color: #6BFFFF; }
        .primary { background: #6BFFFF; color: #262626; }
        .secondary { background: #303030; color: #FFFFFF; border-color: #737373; }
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
