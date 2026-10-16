import { createFileRoute, Link } from "@tanstack/react-router";
import { usePageTranslation } from "@/i18n/page";
import { useEffect } from "react";
import { applyPageLanguage } from "@/i18n";
import { ArrowLeft, ArrowUpRight, BatteryCharging, PlugZap, Sun } from "lucide-react";
import { Logo } from "@/components/Logo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Button } from "@/components/ui/button";
import { SOLUTION_LINES } from "@/lib/solutions";
import { APP_NAME } from "@/lib/brand";
import { parsePageLang, shareMeta, type PageLang } from "@/lib/share-meta";
import solutionsImage from "@/assets/akesn-solutions.jpg";
import solutionsImageSmall from "@/assets/akesn-solutions-768.jpg";

export const Route = createFileRoute("/solutions")({
  validateSearch: (s: Record<string, unknown>): { lang?: PageLang } => ({ lang: parsePageLang(s.lang) }),
  head: ({ match }) => shareMeta({
    lang: match.search.lang,
    title: `Power solutions | ${APP_NAME}`,
    description: "Cut your generator bill, keep the power on and be EV-ready. Request a proposal.",
    path: "/solutions",
  }),
  component: SolutionsPage,
});

function SolutionsPage() {
  const { lang } = Route.useSearch();
  const { t } = usePageTranslation(lang);
  useEffect(() => { if (lang) applyPageLanguage(lang); }, [lang]);
  const icons = { generator: Sun, backup: BatteryCharging, ev: PlugZap };
  return <div className="min-h-screen bg-background text-foreground">
    <header className="border-b border-border"><div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
      <Logo /><LanguageSwitcher />
    </div></header>
    <main className="mx-auto max-w-6xl px-4 pb-12">
      <Button asChild variant="ghost" className="my-4"><Link to="/"><ArrowLeft className="rtl:rotate-180" />{t("common.back")}</Link></Button>
      <h1 className="font-display text-4xl font-bold">{t("solutions.title")}</h1>
      <img src={solutionsImageSmall} srcSet={`${solutionsImageSmall} 768w, ${solutionsImage} 1536w`} sizes="(min-width: 768px) 720px, 100vw" decoding="async" alt={t("solutions.image_alt")} width={1536} height={768} className="mt-6 aspect-[2/1] w-full rounded-lg object-cover" />
      <div className="mt-8 grid gap-8 md:grid-cols-3">
        {SOLUTION_LINES.map(line => { const Icon = icons[line]; return <section key={line} className="border-t border-border pt-5">
          <Icon className="size-7 text-primary" />
          <h2 className="mt-3 font-display text-2xl font-bold">{t(`solutions.${line}_title`)}</h2>
          <p className="mt-3 min-h-24 text-sm leading-relaxed text-muted-foreground">{t(`solutions.${line}_body`)}</p>
          <Button asChild className="mt-4 h-auto min-h-11 whitespace-normal text-start"><Link to="/support" search={{ category: "solutions", solution: line }}>{t("solutions.proposal")}<ArrowUpRight /></Link></Button>
        </section>; })}
      </div>
      <p className="mt-10 border-t border-border pt-5 text-sm"><Link to="/become-host" search={{ lang }} className="font-semibold text-primary underline">{t("host_lead.title")}</Link></p>
    </main>
  </div>;
}