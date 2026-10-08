import { createFileRoute, Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowUpRight, BatteryCharging, PlugZap, Sun } from "lucide-react";
import { Logo } from "@/components/Logo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Button } from "@/components/ui/button";
import { SOLUTION_LINES } from "@/lib/solutions";
import solutionsImage from "@/assets/akesn-solutions.jpg";

export const Route = createFileRoute("/solutions")({
  head: () => ({ meta: [
    { title: "Energy and EV solutions by AKESN | ChargeLink Lebanon" },
    { name: "description", content: "Ask AKESN about reducing generator costs, backup power and EV charger supply and installation in Lebanon." },
    { property: "og:title", content: "Energy and EV solutions by AKESN | ChargeLink Lebanon" },
    { property: "og:description", content: "Cut your generator bill, keep the power on and be EV-ready. Request a proposal from AKESN." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: SolutionsPage,
});

function SolutionsPage() {
  const { t } = useTranslation();
  const icons = { generator: Sun, backup: BatteryCharging, ev: PlugZap };
  return <div className="min-h-screen bg-background text-foreground">
    <header className="border-b border-border"><div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
      <Link to="/"><Logo /></Link><LanguageSwitcher />
    </div></header>
    <main className="mx-auto max-w-6xl px-4 pb-12">
      <Button asChild variant="ghost" className="my-4"><Link to="/"><ArrowLeft className="rtl:rotate-180" />{t("common.back")}</Link></Button>
      <h1 className="font-display text-4xl font-bold">{t("solutions.title")}</h1>
      <img src={solutionsImage} alt={t("solutions.image_alt")} width={1536} height={768} className="mt-6 aspect-[2/1] w-full rounded-lg object-cover" />
      <div className="mt-8 grid gap-8 md:grid-cols-3">
        {SOLUTION_LINES.map(line => { const Icon = icons[line]; return <section key={line} className="border-t border-border pt-5">
          <Icon className="size-7 text-primary" />
          <h2 className="mt-3 font-display text-2xl font-bold">{t(`solutions.${line}_title`)}</h2>
          <p className="mt-3 min-h-24 text-sm leading-relaxed text-muted-foreground">{t(`solutions.${line}_body`)}</p>
          <Button asChild className="mt-4 h-auto min-h-10 whitespace-normal text-start"><Link to="/support" search={{ category: "solutions", solution: line }}>{t("solutions.proposal")}<ArrowUpRight /></Link></Button>
        </section>; })}
      </div>
    </main>
  </div>;
}