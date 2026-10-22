import { clearAccountStorage } from "@/lib/account-storage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { I18nextProvider } from "react-i18next";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import i18n, { applyPageLanguage, isRTL, readStoredLanguage, urlLanguage } from "@/i18n";
import { getVisitorHints, type VisitorHints } from "@/lib/visitor.functions";
import { effectiveLanguage } from "@/lib/visitor-region";
import { requestedLanguage } from "@/lib/page-language";
import { appName } from "@/lib/brand";
import { supabase } from "@/integrations/supabase/client";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/ThemeProvider";
import { CountryProvider } from "@/components/CountryProvider";
import { APP_NAME } from "@/lib/brand";
import { OG_IMAGE, THEME_COLOR } from "@/lib/share-meta";
import { registerServiceWorker } from "@/lib/service-worker";
import { useTranslation } from "react-i18next";
import { OfflineBanner } from "@/components/OfflineBanner";
import { InstallPrompt } from "@/components/InstallPrompt";
import { captureAttribution, clearAttribution, readAttribution } from "@/lib/attribution";
import { recordSignupAttribution } from "@/lib/referrals.functions";
import { claimMySupportRequests } from "@/lib/support.functions";

/* 404 and error pages share the opening page's visual language: cyan hero
   surface, charcoal text, one column with full-width stacked buttons on phones. */
function PageActions({ primary, secondary }: { primary: ReactNode[]; secondary: ReactNode[] }) {
  return (
    <div className="mt-10 flex w-full max-w-sm flex-col gap-3">{[...primary, ...secondary]}</div>
  );
}

const actionLink =
  "inline-flex min-h-12 w-full items-center justify-center rounded-xl px-4 py-3 text-sm font-bold transition-opacity hover:opacity-90";

function NotFoundComponent() {
  const { t } = useTranslation();
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[var(--opening-hero-bg)] px-6 py-16 text-center">
      <p
        className="font-display text-8xl font-extrabold leading-none text-[var(--opening-hero-heading)]"
        aria-hidden
      >
        404
      </p>
      <h1 className="mt-8 font-display text-2xl font-bold text-[var(--opening-hero-text)]">
        {t("common.not_found")}
      </h1>
      <p className="mt-3 max-w-sm text-sm leading-relaxed text-[var(--opening-secondary-text)]">
        {t("common.not_found_body")}
      </p>
      <PageActions
        primary={[
          <a
            key="home"
            href="/"
            className={`${actionLink} bg-[var(--opening-primary-bg)] text-[var(--opening-primary-text)]`}
          >
            {t("common.home")}
          </a>,
        ]}
        secondary={[
          <a
            key="support"
            href="/support"
            className={`${actionLink} border border-[var(--opening-section-border)] bg-[var(--opening-section-bg)] text-[var(--opening-page-text)]`}
          >
            {t("common.contact_support")}
          </a>,
        ]}
      />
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
    <main className="flex min-h-screen flex-col items-center justify-center bg-[var(--opening-hero-bg)] px-6 py-16 text-center">
      <h1 className="font-display text-2xl font-bold text-[var(--opening-hero-text)]">
        {t("common.error_title")}
      </h1>
      <p className="mt-3 max-w-sm text-sm leading-relaxed text-[var(--opening-secondary-text)]">
        {t("common.error_body")}
      </p>
      <PageActions
        primary={[
          <button
            key="retry"
            type="button"
            onClick={() => {
              void router.invalidate();
              reset();
            }}
            className={`${actionLink} bg-[var(--opening-primary-bg)] text-[var(--opening-primary-text)]`}
          >
            {t("common.retry")}
          </button>,
        ]}
        secondary={[
          <a
            key="support"
            href="/support"
            className={`${actionLink} border border-[var(--opening-section-border)] bg-[var(--opening-section-bg)] text-[var(--opening-page-text)]`}
          >
            {t("common.contact_support")}
          </a>,
          <a
            key="home"
            href="/"
            className={`${actionLink} border border-[var(--opening-section-border)] bg-[var(--opening-section-bg)] text-[var(--opening-page-text)]`}
          >
            {t("common.home")}
          </a>,
        ]}
      />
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
      { rel: "icon", href: "/favicon.svg?v=3", type: "image/svg+xml" },
      { rel: "icon", href: "/favicon.ico?v=3", sizes: "any" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/icons/apple-touch-icon.png" },
    ],
  }),
  // Suggestions from the request (host country header, Accept-Language, saved-language cookie).
  // Fetched once per session: later loads reuse the copy kept in sessionStorage. ?lang= is read per load.
  loader: async ({ location }): Promise<VisitorHints> => {
    const requested = requestedLanguage(location.search, (location as { searchStr?: unknown }).searchStr);
    const cached = readCachedHints();
    if (cached) return { ...cached, requested };
    const fresh = await getVisitorHints().catch((): VisitorHints => ({ languages: [], language: "en" }));
    writeCachedHints(fresh);
    return { ...fresh, requested };
  },
  staleTime: Infinity,
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

const HINTS_KEY = "chargelink.visitor";
function readCachedHints(): VisitorHints | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = sessionStorage.getItem(HINTS_KEY);
    return raw ? (JSON.parse(raw) as VisitorHints) : undefined;
  } catch {
    return undefined;
  }
}
function writeCachedHints(hints: VisitorHints) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(HINTS_KEY, JSON.stringify({ ...hints, requested: undefined }));
  } catch {
    /* noop */
  }
}

function RootShell({ children }: { children: ReactNode }) {
  const hints = Route.useLoaderData() as VisitorHints | undefined;
  const lang = hints ? effectiveLanguage(hints) : "en";
  return (
    <html lang={lang} dir={isRTL(lang) ? "rtl" : "ltr"}>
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
  const hints = Route.useLoaderData();
  const firstLang = effectiveLanguage(hints);
  // The server renders each request in its own language through a copy of i18n (the shared one must not
  // change between requests); the browser switches the shared instance before hydrating, so both match.
  const i18nInstance = useMemo(() => {
    if (typeof window !== "undefined") {
      if (i18n.language !== firstLang) void i18n.changeLanguage(firstLang);
      return i18n;
    }
    const base = i18n.options.interpolation ?? {};
    return i18n.cloneInstance({ lng: firstLang, interpolation: { ...base, defaultVariables: { app: appName(firstLang) } } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [userId, setUserId] = useState<string | null>(null);
  const [identityReady, setIdentityReady] = useState(false);
  useEffect(() => {
    // Client boot: load fonts, map CSS, i18n. Dynamic import prevents SSR touching browser APIs.
    void import("@/lib/client-boot").then(() => {
      // A language from the address or one the visitor picked wins; otherwise the suggestion, which is never saved.
      const first = urlLanguage() ?? readStoredLanguage() ?? effectiveLanguage(hints);
      applyPageLanguage(first);
    });
    registerServiceWorker();
    captureAttribution();

    let lastUserId: string | null = null;
    void supabase.auth.getSession().then(({ data }) => { lastUserId = data.session?.user.id ?? null; setUserId(lastUserId); setIdentityReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        setUserId(session?.user.id ?? null);
        setIdentityReady(true);
        // Nothing cached for the previous account (roles, Admin menu, bookings) may show for the next one.
        // SIGNED_IN also fires when a tab regains focus, so only a different account clears the cache.
        const nextUserId = session?.user.id ?? null;
        if (event === "SIGNED_OUT") clearAccountStorage(lastUserId);
        const accountChanged = event === "SIGNED_OUT" || (event === "SIGNED_IN" && nextUserId !== lastUserId);
        lastUserId = nextUserId;
        if (accountChanged) queryClient.clear();
        router.invalidate();
        if (!accountChanged) queryClient.invalidateQueries();
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [queryClient, router, hints.language]);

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
    <I18nextProvider i18n={i18nInstance}>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
      <CountryProvider userId={userId} identityReady={identityReady} hints={hints}>
      <Outlet />
      </CountryProvider>
      <OfflineBanner />
      <InstallPrompt />
      <Toaster position="top-center" richColors />
      </ThemeProvider>
    </QueryClientProvider>
    </I18nextProvider>
  );
}
