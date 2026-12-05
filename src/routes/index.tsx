import { CoBrand } from "@/components/brand/CoBrand";
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ArrowUpRight, BatteryCharging, MessageCircle, PlugZap, ShieldCheck, Sun, Zap } from 'lucide-react';
import { WaslaMark } from '@/components/brand/WaslaMark';
import { getNetworkSummary } from '@/lib/chargers.functions';
import { APP_NAME, appName } from '@/lib/brand';
import { parsePageLang, shareMeta, type PageLang } from '@/lib/share-meta';
import { SUPPORTED_LANGS, applyLanguage, readStoredLanguage } from '@/i18n';
import { NATIVE_NAMES } from '@/lib/languages';
import { Button } from '@/components/ui/button';
import { openingCopy, type OpeningLanguage } from '@/components/opening/copy';
import { PhonePreview } from '@/components/opening/PhonePreview';
import '@/components/opening/opening.css';
import { useCountry } from '@/components/CountryProvider';
import { AccountMenu } from '@/components/AccountMenu';
import { ForYou } from '@/components/home/ForYou';
import { useMyRoles } from '@/hooks/useMyRoles';
import { MapPin as MapPinIcon, CalendarCheck } from 'lucide-react';

export const Route = createFileRoute('/')({
  validateSearch: (s: Record<string, unknown>): { lang?: PageLang } => ({ lang: parsePageLang(s.lang) }),
  head: ({ match }) => shareMeta({
    lang: match.search.lang,
    title: `${APP_NAME} | Charge wherever you are`,
    description: 'Find a charger, check the latest power report, book and pay the host directly. The app never holds your money.',
    path: '/',
  }),
  component: OpeningPage,
});

const languageNames = NATIVE_NAMES;
function OpeningBrand() {
  return <Link to="/" className="opening-brand"><span className="opening-brand-icon"><WaslaMark /></span><span className="opening-brand-name" dir="ltr">{APP_NAME}</span></Link>;
}
function OpeningPage() {
  const { visitor, countries, userId, settings } = useCountry();
  const { t } = useTranslation();
  // ?lang= wins for this page, then a language the visitor picked, then the one suggested from where they are.
  // Picking one here is remembered on this device only; it never touches an account.
  const requestedLang = Route.useSearch().lang;
  const [picked, setPicked] = useState<OpeningLanguage | undefined>();
  useEffect(() => { setPicked(readStoredLanguage()); }, []);
  const language: OpeningLanguage = requestedLang ?? picked ?? visitor.language;
  const navigate = useNavigate();
  // Home is where everyone starts, signed in or not: signed-in people get the same page with their own shortcuts.
  const signedIn = !!userId;
  const { data: roles } = useMyRoles();
  const isHost = roles?.includes('host') ?? false;
  const hostLink = signedIn ? (isHost ? '/host' : '/host/new') : '/auth';
  const driverLink = signedIn ? '/app' : '/auth';
  // Only the languages of the person's country (signed in), or of the detected country; all four when unknown.
  const allowedLangs = (signedIn ? settings?.languages : countries.find(c => c.code === visitor.country)?.languages) ?? [];
  const offeredLangs = SUPPORTED_LANGS.filter(code => !allowedLangs.length || allowedLangs.includes(code));
  const place = userId ? undefined : countries.find(c => c.code === visitor.country);
  const coming = place && !place.is_open ? place : undefined;
  const copy = openingCopy[language];
  const { data: network, isError, refetch } = useQuery({ queryKey: ['network-summary'], queryFn: () => getNetworkSummary() });
  const solutionIcons = [Sun, BatteryCharging, PlugZap];
  const lines = ['generator', 'backup', 'ev'] as const;
  return <div className="opening-page" dir={language === 'ar' ? 'rtl' : 'ltr'} lang={language}>
    <section className="opening-hero">
      <div className="opening-coral-circle" aria-hidden="true" />
      <svg className="opening-flow" viewBox="0 0 700 580" aria-hidden="true"><path d="M-20 520C140 440 60 90 315 70S560 340 740 210"/><path d="M-30 580C140 500 90 155 340 135S590 405 750 280"/></svg>
      <header className="opening-header opening-container"><OpeningBrand /><div className="opening-header-actions"><div className="opening-languages" role="group" aria-label={copy.language}>{offeredLangs.map(code => <Button key={code} variant="ghost" className="opening-language" aria-label={languageNames[code]} aria-pressed={language === code} onClick={() => { setPicked(code); applyLanguage(code); void navigate({ to: '/', search: { lang: code }, replace: true }); }}>{code.toUpperCase()}</Button>)}</div>{signedIn ? <nav className="opening-signed-in" aria-label={copy.how}><Link to="/app" className="opening-signin"><MapPinIcon className="size-4" />{t('nav.map')}</Link><Link to="/app/history" className="opening-signin"><CalendarCheck className="size-4" />{t('nav.bookings')}</Link><AccountMenu /></nav> : <Link to="/auth" className="opening-signin">{copy.signIn}</Link>}</div></header>
      <main className="opening-hero-content opening-container">
        <div className="opening-hero-copy"><div className="opening-live" aria-live="polite">{network ? network.count > 0 ? <><span className="opening-dot opening-dot-mains" /><span><strong className="opening-number-inline">{network.count}</strong> {copy.live}</span></> : <Link to={hostLink}>{copy.firstHosts}</Link> : isError ? <><span>{copy.unavailable}</span><Button variant="ghost" className="opening-button opening-button-dark" onClick={() => void refetch()}>{copy.retry}</Button></> : <span>{copy.loading}</span>}</div>
          <h1>{copy.headline}</h1><p className="opening-subtitle">{copy.subtitle}</p>
          <div className="opening-hero-buttons"><Button asChild className="opening-button opening-button-dark"><Link to={driverLink}><Zap />{signedIn ? copy.search : copy.driver}</Link></Button><Button asChild className="opening-button opening-button-white"><Link to={hostLink}>{copy.host}<ArrowUpRight /></Link></Button></div>
        </div>
        <PhonePreview copy={copy} examples={network?.examples ?? []} />
      </main>
      <svg className="opening-edge" viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 15C400 90 1040-30 1440 15V60H0Z" /></svg>
    </section>
    {signedIn && <ForYou />}
    {coming && <section className="opening-host opening-container opening-coming" aria-live="polite"><div><h2>{copy.comingTitle.replace('{app}', appName(language)).replace('{country}', coming.names[language] ?? coming.names.en ?? coming.code)}</h2><p>{copy.comingBody}</p></div><div className="opening-host-actions"><Button asChild className="opening-button opening-button-cyan"><Link to="/become-host" search={{ lang: language, country: coming.code }}>{copy.callMe}<ArrowRight /></Link></Button><Link to="/support" search={{ lang: language, country: coming.code, category: 'other' }}>{copy.notifyOpen}</Link></div></section>}
    <section className="opening-section opening-container"><div className="opening-section-heading"><h2>{copy.how}</h2><p className="opening-section-note">{copy.howNote}</p></div><div className="opening-steps">{copy.steps.map(([title, body], index) => <article className="opening-step" key={index}><span className="opening-number">0{index + 1}</span><h3>{title}</h3><p>{body}</p>{index === 1 && <div className="opening-statuses"><span><i className="opening-dot opening-dot-mains" />{copy.grid}</span><span><i className="opening-dot opening-dot-generator" />{copy.generator}</span><span><i className="opening-dot" />{copy.noPower}</span></div>}</article>)}</div></section>
    <section className="opening-host opening-container"><div><h2>{copy.hostTitle}</h2><p>{copy.hostBody}</p></div><div className="opening-host-actions"><Button asChild className="opening-button opening-button-cyan"><Link to={hostLink}>{copy.become}<ArrowRight /></Link></Button><Link to="/become-host" search={{ lang: language }}>{copy.callMe}</Link><a href="/solutions?solution=ev">{copy.noCharger}</a></div></section>
    <section className="opening-solutions opening-container"><div className="opening-section-heading"><h2>{copy.solutions}</h2><span className="opening-section-note">{copy.solutionNote}</span></div><div>{lines.map((line,index) => { const Icon = solutionIcons[index]; return <a key={line} href={`/solutions?solution=${line}`} className="opening-solution-row">{Icon && <Icon />}<strong>{copy.lines[index]}</strong><ArrowUpRight /></a>; })}</div></section>
    <section className="opening-trust opening-container"><article className="opening-trust-tile"><ShieldCheck /><div><h3>{copy.verified}</h3><p>{copy.verifiedBody}</p></div></article><Link to="/support" className="opening-trust-tile"><MessageCircle /><div><h3>{copy.support}</h3><p>{copy.supportBody}</p></div></Link></section>
    <footer className="opening-footer"><div className="opening-container"><div className="opening-footer-top"><CoBrand label={copy.production} /><nav aria-label={copy.contact}><Link to="/become-host" search={{ lang: language }}>{copy.become}</Link><Link to="/solutions">{copy.solutionsLink}</Link><Link to="/support">{copy.contact}</Link><Link to="/legal">{copy.terms}</Link></nav></div><p className="opening-footer-note" dir={language === 'ar' ? 'rtl' : 'ltr'}>{copy.footer}</p></div></footer>
  </div>;
}
