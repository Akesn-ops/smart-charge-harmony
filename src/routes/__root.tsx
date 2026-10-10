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
import { useTranslation } from "react-i18next";
import { OfflineBanner } from "@/components/OfflineBanner";
import { captureAttribution, clearAttribution, readAttribution } from "@/lib/attribution";
import { recordSignupAttribution } from "@/lib/referrals.functions";
import { claimMySupportRequests } from "@/lib/support.functions";

function NotFoundComponent() {
  const { t } = useTranslation();
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <p className="text-7xl font-display font-extrabold text-foreground" aria-hidden>404</p>
        <h1 className="mt-4 font-display text-xl font-bold text-foreground">{t("common.not_found")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("common.not_found_body")}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <a href="/" className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90">
            {t("common.home")}
          </a>
          <a href="/support" className="inline-flex min-h-11 items-center rounded-xl border border-border bg-card px-4 py-2 text-sm font-bold text-foreground transition-colors hover:bg-muted">
            {t("common.contact_support")}
          </a>
        </div>
      </div>
    </main>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  const { t } = useTranslation();
  useEffect(() => {
    console.error(error);
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div role="alert" className="max-w-md text-center">
        <h1 className="font-display text-xl font-bold text-foreground">{t("common.error_title")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("common.error_body")}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={() => { void router.invalidate(); reset(); }} className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90">
            {t("common.retry")}
          </button>
          <a href="/support" className="inline-flex min-h-11 items-center rounded-xl border border-border bg-card px-4 py-2 text-sm font-bold text-foreground transition-colors hover:bg-muted">
            {t("common.contact_support")}
          </a>
          <a href="/" className="inline-flex min-h-11 items-center rounded-xl border border-border bg-card px-4 py-2 text-sm font-bold text-foreground transition-colors hover:bg-muted">
            {t("common.home")}
          </a>
        </div>
      </div>
    </main>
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
    captureAttribution();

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

  // After sign-up / sign-in, hand the stored first campaign touch to the server once, then forget it.
  useEffect(() => {
    if (!userId) return;
    claimMySupportRequests().catch(() => undefined);
    const touch = readAttribution();
    if (!touch) return;
    recordSignupAttribution({ data: touch })
      .then(() => clearAttribution())
      .catch((err) => console.error("signup attribution not recorded:", err));
  }, [userId]);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
      <CountryProvider userId={userId} identityReady={identityReady}>
      <Outlet />
      </CountryProvider>
      <OfflineBanner />
      <Toaster position="top-center" richColors />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
