import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { applyLanguage, detectStoredLanguage } from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/ThemeProvider";
import { CountryProvider } from "@/components/CountryProvider";
import { APP_NAME } from "@/lib/brand";
import { OG_IMAGE, THEME_COLOR } from "@/lib/share-meta";
import { registerServiceWorker } from "@/lib/service-worker";

function NotFoundComponent() {
  const label = typeof document !== "undefined" ? document.documentElement.lang : "ar";
  const notFound = label === "en" ? "Page not found" : label === "fr" ? "Page introuvable" : label === "ar" ? "الصفحة غير موجودة" : "Page not found";
  const back = label === "en" ? "Back" : label === "fr" ? "Retour" : label === "ar" ? "رجوع" : "Back";
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-display font-extrabold text-foreground">404</h1>
        <p className="mt-4 text-sm text-muted-foreground uppercase tracking-widest">{notFound}</p>
        <a href="/" className="mt-6 inline-block rounded-xl bg-primary px-4 py-2 font-bold uppercase text-sm text-primary-foreground hover:bg-primary/90 transition-colors">
          {back}
        </a>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  useEffect(() => {
    console.error(error);
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);
  const label = typeof document !== "undefined" ? document.documentElement.lang : "ar";
  const title = label === "en" ? "Something went wrong" : label === "fr" ? "Une erreur s'est produite" : label === "ar" ? "حدث خطأ ما" : "Something went wrong";
  const sub = label === "en" ? "Retry or go home." : label === "fr" ? "Réessayez ou revenez à l'accueil." : label === "ar" ? "أعد المحاولة أو عد للرئيسية." : "Retry or go home.";
  const retry = label === "en" ? "Retry" : label === "fr" ? "Réessayer" : label === "ar" ? "إعادة المحاولة" : "Retry";
  const home = label === "en" ? "Home" : label === "fr" ? "Accueil" : label === "ar" ? "الرئيسية" : "Home";
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-display font-bold uppercase text-foreground">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{sub}</p>
        <div className="mt-6 flex justify-center gap-2">
          <button onClick={() => { router.invalidate(); reset(); }} className="rounded-xl bg-primary px-4 py-2 font-bold uppercase text-sm text-primary-foreground hover:bg-primary/90 transition-colors">
            {retry}
          </button>
          <a href="/" className="rounded-xl border border-border bg-card px-4 py-2 font-bold uppercase text-sm text-foreground hover:bg-muted transition-colors">
            {home}
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: `${APP_NAME} — EV charging marketplace` },
      { name: "description", content: `Find and book EV charging in your country. Drivers pay hosts directly after charging; ${APP_NAME} does not process payments during the pilot.` },
      { name: "author", content: APP_NAME },
      { name: "theme-color", content: THEME_COLOR },
      { name: "application-name", content: APP_NAME },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: APP_NAME },
      { property: "og:site_name", content: APP_NAME },
      { property: "og:title", content: `${APP_NAME} — EV charging marketplace` },
      { property: "og:description", content: "Shared EV charging: book and pay the host directly." },
      { property: "og:type", content: "website" },
      { property: "og:image", content: OG_IMAGE },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: OG_IMAGE },
      { name: "google-site-verification", content: "41KUMWoLnpViDG7WG0XmJsRI_AhLd3Ecx0T11iNAkEw" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/icons/apple-touch-icon.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();

  const [userId, setUserId] = useState<string | null>(null);
  const [identityReady, setIdentityReady] = useState(false);
  useEffect(() => {
    // Client boot: load fonts, map CSS, i18n. Dynamic import prevents SSR touching browser APIs.
    void import("@/lib/client-boot").then(() => {
      applyLanguage(detectStoredLanguage());
    });
    registerServiceWorker();

    void supabase.auth.getSession().then(({ data }) => { setUserId(data.session?.user.id ?? null); setIdentityReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        setUserId(session?.user.id ?? null);
        setIdentityReady(true);
        router.invalidate();
        if (event !== "SIGNED_OUT") {
          queryClient.invalidateQueries();
        }
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [queryClient, router]);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
      <CountryProvider userId={userId} identityReady={identityReady}>
      <Outlet />
      </CountryProvider>
      <Toaster position="top-center" richColors />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
