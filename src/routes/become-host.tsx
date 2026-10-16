import { createFileRoute, Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useEffect } from "react";
import { applyPageLanguage } from "@/i18n";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/Logo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { HostLeadForm } from "@/components/HostLeadForm";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/lib/brand";
import { parsePageLang, shareMeta, type PageLang } from "@/lib/share-meta";

export const Route = createFileRoute("/become-host")({
  validateSearch: (s: Record<string, unknown>): { lang?: PageLang; country?: string } => ({
    lang: parsePageLang(s.lang),
    country: typeof s.country === "string" && /^[A-Z]{2}$/.test(s.country) ? s.country : undefined,
  }),
  head: ({ match }) => shareMeta({
    lang: match.search.lang,
    title: `Become a host | ${APP_NAME}`,
    description: "Leave your place and contact details and the team will call you about hosting a charger.",
    path: "/become-host",
  }),
  component: BecomeHostPage,
});

function BecomeHostPage() {
  const { t } = useTranslation();
  const { lang, country } = Route.useSearch();
  useEffect(() => { if (lang) applyPageLanguage(lang); }, [lang]);
  return <div className="min-h-screen bg-background">
    <header className="border-b border-border"><div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3"><Logo /><LanguageSwitcher /></div></header>
    <main className="mx-auto max-w-xl px-4 py-8">
      <Button asChild variant="ghost" className="mb-2"><Link to="/"><ArrowLeft className="rtl:rotate-180" />{t("common.back")}</Link></Button>
      <h1 className="font-display text-3xl font-extrabold">{t("host_lead.title")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t("host_lead.subtitle")}</p>
      <HostLeadForm initialCountry={country} />
    </main>
  </div>;
}
