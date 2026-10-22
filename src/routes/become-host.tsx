import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useEffect, useState } from "react";
import { ArrowDown, ArrowUpRight, LifeBuoy, MessageCircle, PlugZap, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { WaslaMark } from "@/components/brand/WaslaMark";
import { HostLeadForm } from "@/components/HostLeadForm";
import { Button } from "@/components/ui/button";
import { APP_NAME, appName } from "@/lib/brand";
import { parsePageLang, shareMeta, SITE_URL, type PageLang } from "@/lib/share-meta";
import { SUPPORTED_LANGS, applyLanguage, applyPageLanguage, isRTL, readStoredLanguage } from "@/i18n";
import { NATIVE_NAMES } from "@/lib/languages";
import { whatsappUrl } from "@/lib/support";
import { useCountry } from "@/components/CountryProvider";
import heroImage from "@/assets/become-host-hero.jpg";
import "@/components/opening/opening.css";

export const Route = createFileRoute("/become-host")({
  validateSearch: (s: Record<string, unknown>): { lang?: PageLang; country?: string } => ({
    lang: parsePageLang(s.lang),
    country: typeof s.country === "string" && /^[A-Z]{2}$/.test(s.country) ? s.country : undefined,
  }),
  head: ({ match }) => shareMeta({
    lang: match.search.lang,
    title: `Earn from your EV charger | ${APP_NAME}`,
    description: "List your charger, set your own price and hours, and get paid directly by drivers. Listing and verification are free during the pilot.",
    path: "/become-host",
    image: `${SITE_URL}/og-become-host.png`,
  }),
  component: BecomeHostPage,
});

function HostBrand() {
  return <Link to="/" className="opening-brand"><span className="opening-brand-icon"><WaslaMark /></span><span><span className="opening-brand-name" dir="ltr">{APP_NAME}</span><span className="opening-by" dir="ltr">by AKESN</span></span></Link>;
}

function BecomeHostPage() {
  const { t, i18n } = useTranslation();
  const { visitor, settings } = useCountry();
  const navigate = useNavigate();
  const { lang, country } = Route.useSearch();
  // ?lang= wins, then a language the visitor picked on this device, then the suggestion from where they are.
  const [picked, setPicked] = useState<string | undefined>();
  useEffect(() => { setPicked(readStoredLanguage()); }, []);
  const language = lang ?? picked ?? visitor.language;
  useEffect(() => { if (lang) applyPageLanguage(lang); }, [lang]);

  const app = appName(i18n.language);
  const rtl = isRTL(i18n.language);
  const switchLanguage = (code: string) => {
    applyLanguage(code);
    void navigate({ to: "/become-host", search: { lang: code as PageLang, ...(country ? { country } : {}) }, replace: true });
  };
  const benefits = [
    { icon: SlidersHorizontal, title: t("host_page.b1_title"), body: t("host_page.b1_body") },
    { icon: ShieldCheck, title: t("host_page.b2_title"), body: t("host_page.b2_body") },
    { icon: PlugZap, title: t("host_page.b3_title"), body: t("host_page.b3_body"), link: true },
  ];
  const steps = [
    [t("host_page.s1_title"), t("host_page.s1_body")],
    [t("host_page.s2_title"), t("host_page.s2_body")],
    [t("host_page.s3_title"), t("host_page.s3_body")],
  ];
  const faqs = [1, 2, 3, 4, 5].map(n => [t(`host_page.faq${n}_q`), t(`host_page.faq${n}_a`, { app })]);

  return <div className="opening-page host-landing" dir={rtl ? "rtl" : "ltr"} lang={i18n.language}>
    <section className="opening-hero">
      <div className="opening-coral-circle" aria-hidden="true" />
      <svg className="opening-flow" viewBox="0 0 700 580" aria-hidden="true"><path d="M-20 520C140 440 60 90 315 70S560 340 740 210" /><path d="M-30 580C140 500 90 155 340 135S590 405 750 280" /></svg>
      <header className="opening-header opening-container">
        <HostBrand />
        <div className="opening-header-actions">
          <div className="opening-languages" role="group" aria-label={t("host_page.badge")}>
            {SUPPORTED_LANGS.map(code => <Button key={code} variant="ghost" className="opening-language" aria-label={NATIVE_NAMES[code]} aria-pressed={language === code} onClick={() => switchLanguage(code)}>{code.toUpperCase()}</Button>)}
          </div>
        </div>
      </header>
      <main className="opening-hero-content opening-container host-landing-hero">
        <div className="opening-hero-copy">
          <span className="host-landing-badge">{t("host_page.badge")}</span>
          <h1>{t("host_page.hero_title")}</h1>
          <p className="opening-subtitle">{t("host_page.hero_sub", { app })}</p>
          <div className="opening-hero-buttons">
            <Button asChild className="opening-button opening-button-dark"><a href="#host-form">{t("host_page.hero_cta")}<ArrowDown /></a></Button>
          </div>
        </div>
        <img src={heroImage} alt={t("host_page.hero_alt")} width={1024} height={1024} className="host-landing-hero-img" />
      </main>
      <svg className="opening-edge" viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 15C400 90 1040-30 1440 15V60H0Z" /></svg>
    </section>

    <section className="opening-section opening-container">
      <div className="opening-section-heading"><h2>{t("host_page.benefits_title", { app })}</h2></div>
      <div className="opening-steps">
        {benefits.map(({ icon: Icon, title, body, link }) => <article className="opening-step" key={title}>
          <span className="opening-number host-landing-icon"><Icon /></span>
          <h3>{title}</h3>
          <p>{body}</p>
          {link && <a href="/solutions?solution=ev" className="host-landing-link">{t("host_page.b3_link")}<ArrowUpRight /></a>}
        </article>)}
      </div>
    </section>

    <section className="opening-section opening-container">
      <div className="opening-section-heading"><h2>{t("host_page.how_title")}</h2></div>
      <div className="opening-steps">
        {steps.map(([title, body], index) => <article className="opening-step" key={index}>
          <span className="opening-number">0{index + 1}</span>
          <h3>{title}</h3>
          <p>{body}</p>
        </article>)}
      </div>
    </section>

    <section className="opening-section opening-container">
      <div className="opening-section-heading"><h2>{t("host_page.faq_title")}</h2></div>
      <div className="host-faq">
        {faqs.map(([q, a]) => <details className="host-faq-item" key={q}><summary>{q}</summary><p>{a}</p></details>)}
      </div>
    </section>

    <section id="host-form" className="opening-section opening-container host-form-section">
      <div className="opening-section-heading"><h2>{t("host_page.form_title")}</h2><p className="opening-section-note">{t("host_lead.subtitle")}</p></div>
      <HostLeadForm initialCountry={country} />
      <div className="host-whatsapp">
        {settings?.supportWhatsapp
          ? <Button asChild className="opening-button opening-button-cyan"><a href={whatsappUrl()} target="_blank" rel="noopener noreferrer"><MessageCircle />{t("host_page.whatsapp")}</a></Button>
          : <Button asChild className="opening-button opening-button-cyan"><Link to="/support"><LifeBuoy />{t("support.contact_us")}</Link></Button>}
      </div>
    </section>

    <footer className="opening-footer"><div className="opening-container"><div className="opening-footer-top"><HostBrand /><nav aria-label={t("host_page.nav_contact")}>{settings?.supportWhatsapp && <a href={whatsappUrl()} target="_blank" rel="noopener noreferrer">{t("support.whatsapp")}</a>}<Link to="/solutions">{t("host_page.nav_solutions")}</Link><Link to="/support">{t("host_page.nav_contact")}</Link><Link to="/legal">{t("host_page.nav_terms")}</Link></nav></div></div></footer>
  </div>;
}
