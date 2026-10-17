import { createRoot } from 'react-dom/client';
import { createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router';
import { I18nextProvider, useTranslation } from 'react-i18next';
import i18n from '@/i18n';
import { SignedInNavigation } from '@/components/SignedInNavigation';
import { Button } from '@/components/ui/button';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { Bell, MapPin, Route, History, Wallet, LayoutDashboard, PlugZap, CalendarDays, TrendingUp, UserRound, Sparkles, MessageCircle, ClipboardCheck, Inbox, Users, Settings, LogOut, ArrowLeftRight } from 'lucide-react';
import '@/styles.css';
const q = new URLSearchParams(location.search);
const lang=q.get('lang') ?? 'en';
await i18n.changeLanguage(lang);
document.documentElement.dir=lang==='ar'?'rtl':'ltr';
document.documentElement.className=q.get('theme') ?? 'light';
function Sample(){const {t}=useTranslation();const host=q.get('mode')==='host';return <><SignedInNavigation
 mainLinks={host ? [{to:'/host', label:t('nav.dashboard'),icon:LayoutDashboard,active:true},{to:'/host',hash:'host-chargers',label:t('nav.chargers'),icon:PlugZap},{to:'/host/reservations',label:t('nav.reservations'),icon:CalendarDays},{to:'/host/earnings',label:t('nav.earnings'),icon:TrendingUp}] : [{to:'/app',label:t('nav.explore'),icon:MapPin,active:true},{to:'/app/trip',label:t('nav.trip'),icon:Route},{to:'/app/history',label:t('nav.history'),icon:History},{to:'/app/wallet',label:t('nav.wallet'),icon:Wallet}]}
 adminLinks={[{to:'/admin',label:t('admin_overview.nav'),icon:LayoutDashboard},{to:'/admin/chargers',label:t('admin.nav'),icon:ClipboardCheck,count:12},{to:'/admin/support',label:t('contact.inbox'),icon:Inbox,count:7},{to:'/admin/leads',label:t('host_lead.nav'),icon:Users},{to:'/admin/growth',label:t('growth.nav'),icon:TrendingUp},{to:'/admin/payments',label:t('host.dash_payments'),icon:Wallet},{to:'/admin/settings',label:t('admin_settings.nav'),icon:Settings}]}
 accountLinks={[{to:'/app/profile',label:t('nav.profile'),icon:UserRound},{to:'/app/ai',label:t('driver.ask_ai'),icon:Sparkles},{to:'/support',label:t('nav.contact'),icon:MessageCircle}]}
 bell={<Button variant="outline" size="icon" aria-label="Notifications" className="size-11"><Bell/></Button>}
 language={<div className="flex gap-1">{['AR','EN','FR'].map(l=><Button key={l} size="sm" variant="ghost" className="min-h-11 min-w-11">{l}</Button>)}</div>}
 help={<a href="#help">{t('support.whatsapp')}</a>}
 modeSwitch={<DropdownMenuItem className="min-h-11"><ArrowLeftRight/>{t(host?'nav.switch_to_driver':'nav.switch_to_host')}</DropdownMenuItem>}
 signOut={<DropdownMenuItem className="min-h-11 text-destructive"><LogOut/>{t('auth.sign_out')}</DropdownMenuItem>}/><div className="explore-screen relative bg-secondary" style={{'--explore-top':'64px'} as React.CSSProperties}/></>}
const rootRoute=createRootRoute();
const sampleRoute=createRoute({getParentRoute:()=>rootRoute,path:'/header-layout-check.html',component:Sample});
const router=createRouter({routeTree:rootRoute.addChildren([sampleRoute])});
createRoot(document.getElementById('root') as HTMLElement).render(<I18nextProvider i18n={i18n}><RouterProvider router={router}/></I18nextProvider>);
