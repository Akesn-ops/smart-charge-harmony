import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ArrowUpRight, BatteryCharging, MessageCircle, PlugZap, ShieldCheck, Sun, Zap } from 'lucide-react';
import { getNetworkSummary } from '@/lib/chargers.functions';
import { APP_NAME } from '@/lib/brand';
import { SUPPORTED_LANGS } from '@/i18n';
import { whatsappUrl } from '@/lib/support';
import { Button } from '@/components/ui/button';
import { openingCopy, type OpeningLanguage } from '@/components/opening/copy';
import { PhonePreview } from '@/components/opening/PhonePreview';
import '@/components/opening/opening.css';
import { useCountry } from '@/components/CountryProvider';

export const Route = createFileRoute('/')({
  head: () => ({
    meta: [
      { title: `${APP_NAME} by AKESN | Charge wherever you are` },
      { name: 'description', content: 'Find a charger, check the latest power report, book and pay the host directly. Free charger verification by AKESN.' },
      { property: 'og:title', content: `${APP_NAME} by AKESN | Charge wherever you are` },
      { property: 'og:description', content: 'A charger nearby. Book, charge and pay the host directly. The app never holds your money.' },
      { property: 'og:type', content: 'website' },
      { property: 'og:url', content: 'https://smart-charge-harmony.lovable.app/' },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
    links: [{ rel: 'canonical', href: 'https://smart-charge-harmony.lovable.app/' }],
  }),
  component: OpeningPage,
});

const languageNames = { ar: 'العربية', en: 'English', fr: 'Français' };
function OpeningBrand() {
  return <Link to="/" className="opening-brand"><span className="opening-brand-icon"><Zap /></span><span><span className="opening-brand-name" dir="ltr">{APP_NAME}</span><span className="opening-by" dir="ltr">by AKESN</span></span></Link>;
}
function OpeningPage() {
  useCountry(); // Refresh the support link when the safe country catalog hydrates.
  // Page-local language never changes the authenticated user's stored preferences.
  const [language, setLanguage] = useState<OpeningLanguage>('en');
  useEffect(() => {
    const matched = navigator.languages.map(value => value.toLowerCase().split('-')[0]).find(value => SUPPORTED_LANGS.some(code => code === value));
    if (matched === 'ar' || matched === 'fr' || matched === 'en') setLanguage(matched);
  }, []);
  const copy = openingCopy[language];
  const { data: network, isError, refetch } = useQuery({ queryKey: ['network-summary'], queryFn: () => getNetworkSummary() });
  const solutionIcons = [Sun, BatteryCharging, PlugZap];
  const lines = ['generator', 'backup', 'ev'] as const;
  return <div className="opening-page" dir={language === 'ar' ? 'rtl' : 'ltr'} lang={language}>
    <section className="opening-hero">
      <div className="opening-coral-circle" aria-hidden="true" />
      <svg className="opening-flow" viewBox="0 0 700 580" aria-hidden="true"><path d="M-20 520C140 440 60 90 315 70S560 340 740 210"/><path d="M-30 580C140 500 90 155 340 135S590 405 750 280"/></svg>
      <header className="opening-header opening-container"><OpeningBrand /><div className="opening-header-actions"><div className="opening-languages" role="group" aria-label={copy.language}>{SUPPORTED_LANGS.map(code => <Button key={code} variant="ghost" className="opening-language" aria-label={languageNames[code]} aria-pressed={language === code} onClick={() => setLanguage(code)}>{code.toUpperCase()}</Button>)}</div><Link to="/auth" className="opening-signin">{copy.signIn}</Link></div></header>
      <main className="opening-hero-content opening-container">
        <div className="opening-hero-copy"><div className="opening-live" aria-live="polite">{network ? network.count > 0 ? <><span className="opening-dot opening-dot-mains" /><span><strong className="opening-number-inline">{network.count}</strong> {copy.live}</span></> : <Link to="/auth">{copy.firstHosts}</Link> : isError ? <><span>{copy.unavailable}</span><Button variant="ghost" className="opening-button opening-button-dark" onClick={() => void refetch()}>{copy.retry}</Button></> : <span>{copy.loading}</span>}</div>
          <h1>{copy.headline}</h1><p className="opening-subtitle">{copy.subtitle}</p>
          <div className="opening-hero-buttons"><Button asChild className="opening-button opening-button-dark"><Link to="/auth"><Zap />{copy.driver}</Link></Button><Button asChild className="opening-button opening-button-white"><Link to="/auth">{copy.host}<ArrowUpRight /></Link></Button></div>
        </div>
        <PhonePreview copy={copy} examples={network?.examples ?? []} />
      </main>
      <svg className="opening-edge" viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 15C400 90 1040-30 1440 15V60H0Z" /></svg>
    </section>
    <section className="opening-section opening-container"><div className="opening-section-heading"><h2>{copy.how}</h2><p className="opening-section-note">{copy.howNote}</p></div><div className="opening-steps">{copy.steps.map(([title, body], index) => <article className="opening-step" key={index}><span className="opening-number">0{index + 1}</span><h3>{title}</h3><p>{body}</p>{index === 1 && <div className="opening-statuses"><span><i className="opening-dot opening-dot-mains" />{copy.grid}</span><span><i className="opening-dot opening-dot-generator" />{copy.generator}</span><span><i className="opening-dot" />{copy.noPower}</span></div>}</article>)}</div></section>
    <section className="opening-host opening-container"><div><h2>{copy.hostTitle}</h2><p>{copy.hostBody}</p></div><div className="opening-host-actions"><Button asChild className="opening-button opening-button-cyan"><Link to="/auth">{copy.become}<ArrowRight /></Link></Button><a href="/solutions?solution=ev">{copy.noCharger}</a></div></section>
    <section className="opening-solutions opening-container"><div className="opening-section-heading"><h2>{copy.solutions}</h2><span className="opening-section-note">{copy.solutionNote}</span></div><div>{lines.map((line,index) => { const Icon = solutionIcons[index]; return <a key={line} href={`/solutions?solution=${line}`} className="opening-solution-row">{Icon && <Icon />}<strong>{copy.lines[index]}</strong><ArrowUpRight /></a>; })}</div></section>
    <section className="opening-trust opening-container"><article className="opening-trust-tile"><ShieldCheck /><div><h3>{copy.verified}</h3><p>{copy.verifiedBody}</p></div></article><Link to="/support" className="opening-trust-tile"><MessageCircle /><div><h3>{copy.support}</h3><p>{copy.supportBody}</p></div></Link></section>
    <footer className="opening-footer"><div className="opening-container"><div className="opening-footer-top"><OpeningBrand /><nav aria-label={copy.contact}><a href={whatsappUrl()} target="_blank" rel="noopener noreferrer">{copy.whatsapp}</a><Link to="/solutions">{copy.solutionsLink}</Link><Link to="/support">{copy.contact}</Link><Link to="/legal">{copy.terms}</Link></nav></div><p className="opening-footer-note" dir={language === 'ar' ? 'rtl' : 'ltr'}>AKESN · {copy.footer}</p></div></footer>
  </div>;
}
