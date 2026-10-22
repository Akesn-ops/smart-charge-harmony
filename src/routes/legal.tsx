import { createFileRoute, Link } from "@tanstack/react-router";
import { usePageTranslation } from "@/i18n/page";
import { useEffect } from "react";
import { applyPageLanguage } from "@/i18n";
import { Logo } from "@/components/Logo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { supportPhoneDisplay, whatsappUrl } from "@/lib/support";
import { useCountry } from "@/components/CountryProvider";
import { APP_NAME } from "@/lib/brand";
import { parsePageLang, shareMeta, type PageLang } from "@/lib/share-meta";

export const Route = createFileRoute("/legal")({
  validateSearch: (s: Record<string, unknown>): { lang?: PageLang } => ({ lang: parsePageLang(s.lang) }),
  head: ({ match }) => shareMeta({
    lang: match.search.lang,
    title: `Terms, payments and privacy | ${APP_NAME}`,
    description: `How ${APP_NAME} works during the pilot: drivers pay hosts directly, the host enters the energy reading, and how your data is handled and deleted.`,
    path: "/legal",
    type: "article",
  }),
  component: LegalPage,
});

const SECTIONS = ["about", "payments", "energy", "responsibility", "data", "privacy", "host_leads", "deletion", "contact"] as const;

function LegalPage() {
  const { settings } = useCountry();
  const { lang } = Route.useSearch();
  const { t } = usePageTranslation(lang);
  useEffect(() => { if (lang) applyPageLanguage(lang); }, [lang]);
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Logo />
          <LanguageSwitcher />
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="font-display text-3xl font-extrabold">{t("legal.title")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("legal.updated")}</p>
        <p className="mt-6 rounded-2xl border border-primary/30 bg-primary/10 p-4 text-sm leading-relaxed">{t("legal.summary")}</p>
        <p className="mt-4 text-sm leading-relaxed">{t("legal.free_verification")}</p>
        {SECTIONS.map((k) => (
          <section key={k} className="mt-8">
            <h2 className="font-display text-xl font-extrabold">{t(`legal.${k}_title`)}</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-foreground/90">{t(`legal.${k}_body`, { phone: supportPhoneDisplay() })}</p>
            {k === "contact" && settings?.supportWhatsapp && (
              <a href={whatsappUrl()} target="_blank" rel="noopener noreferrer" dir="ltr" className="mt-2 inline-block text-sm font-semibold text-primary underline">
                WhatsApp {supportPhoneDisplay()}
              </a>
            )}
            {k === "contact" && (
              <Link to="/support" className="ms-4 mt-2 inline-block text-sm font-semibold text-primary underline">{t("contact.legal_link")}</Link>
            )}
          </section>
        ))}
      </main>
    </div>
  );
}
