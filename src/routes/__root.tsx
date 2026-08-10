import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { applyLanguage, detectStoredLanguage } from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import { Toaster } from "@/components/ui/sonner";

function NotFoundComponent() {
  const label = typeof document !== "undefined" ? document.documentElement.lang : "es";
  const notFound = label === "en" ? "Page not found" : label === "ar" ? "الصفحة غير موجودة" : "Página no encontrada";
  const back = label === "en" ? "Back" : label === "ar" ? "رجوع" : "Volver";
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

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  useEffect(() => {
    console.error(error);
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);
  const label = typeof document !== "undefined" ? document.documentElement.lang : "es";
  const title = label === "en" ? "Something went wrong" : label === "ar" ? "حدث خطأ ما" : "Algo falló";
  const sub = label === "en" ? "Retry or go home." : label === "ar" ? "أعد المحاولة أو عد للرئيسية." : "Reintenta o vuelve al inicio.";
  const retry = label === "en" ? "Retry" : label === "ar" ? "إعادة المحاولة" : "Reintentar";
  const home = label === "en" ? "Home" : label === "ar" ? "الرئيسية" : "Inicio";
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
      { title: "ChargeLink — Marketplace global de carga eléctrica" },
      { name: "description", content: "Encuentra, reserva y paga puntos de carga EV en Chile, Líbano y el mundo. IA que elige el mejor cargador para ti." },
      { name: "author", content: "ChargeLink" },
      { property: "og:title", content: "ChargeLink — Marketplace global de carga eléctrica" },
      { property: "og:description", content: "Marketplace global de puntos de carga para vehículos eléctricos e híbridos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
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

  useEffect(() => {
    // Client boot: load fonts, leaflet CSS, i18n. Dynamic import prevents SSR touching browser APIs.
    void import("@/lib/client-boot").then(() => {
      applyLanguage(detectStoredLanguage());
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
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
      <Outlet />
      <Toaster position="top-center" richColors />
    </QueryClientProvider>
  );
}
