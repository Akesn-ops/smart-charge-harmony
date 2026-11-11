import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { LogOut, MapPin, Route, History, Wallet, LayoutDashboard, PlugZap, TrendingUp, UserRound, MessageCircle, LifeBuoy, ClipboardCheck, Settings, ArrowLeftRight, Plus, Lightbulb } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMyRoles } from "@/hooks/useMyRoles";
import { WhatsAppHelp } from "@/components/Support";
import { useAccountIntent } from "@/hooks/useAccountIntent";
import { usesBothModes } from "@/lib/account-intent";
import { useQuery } from "@tanstack/react-query";
import { adminSupportCounts } from "@/lib/support.functions";
import { adminPendingChargerCount } from "@/lib/chargers.functions";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { NotificationBell } from "@/components/NotificationBell";
import { SignedInNavigation, type NavigationItem } from "@/components/SignedInNavigation";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { adminHostLeadCounts } from "@/lib/host-leads.functions";
import { isAdminRole } from "@/lib/admin-navigation";

export function AppHeader({ role }: { role: "driver" | "host" | "admin" }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const qc = useQueryClient();
  const [helpOpen, setHelpOpen] = useState(false);
  const chargingFlow = pathname === "/app" || pathname === "/app/" || /^\/app\/(sessions|reservations|chargers)(\/|$)/.test(pathname);
  const { data: roles } = useMyRoles();
  const isHost = roles?.includes("host") ?? false;
  const account = useAccountIntent();
  const both = !!roles && !!account.data && usesBothModes(account.data.intent, roles);
  const isAdmin = isAdminRole(roles);
  const countFn = useServerFn(adminSupportCounts);
  const { data: inbox } = useQuery({ queryKey: ["admin-support-count"], queryFn: () => countFn(), enabled: isAdmin, refetchInterval: 60_000 });
  const pendingFn = useServerFn(adminPendingChargerCount);
  const { data: pending } = useQuery({ queryKey: ["admin-pending-count"], queryFn: () => pendingFn(), enabled: isAdmin, refetchInterval: 60_000 });
  const leadsFn = useServerFn(adminHostLeadCounts);
  const { data: leads } = useQuery({ queryKey: ["admin-host-lead-counts"], queryFn: () => leadsFn(), enabled: isAdmin, refetchInterval: 60_000 });

  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  };

  const adminTabs: NavigationItem[] = [
    { to: "/admin", label: t("admin_space.todo"), icon: ClipboardCheck, count: (pending?.pending ?? 0) + (inbox?.open ?? 0) + (leads?.byStatus.new ?? 0) },
    { to: "/admin/network", label: t("admin_space.network"), icon: TrendingUp },
    { to: "/admin/settings", label: t("admin_space.settings"), icon: Settings },
  ];
  const mainLinks: NavigationItem[] = role === "admin" ? adminTabs : role === "driver" ? [
    { to: "/app", label: t("nav.explore"), icon: MapPin },
    { to: "/app/trip", label: t("nav.trip"), icon: Route },
    { to: "/app/history", label: t("nav.history"), icon: History },
    { to: "/app/wallet", label: t("nav.wallet"), icon: Wallet },
  ] : [
    { to: "/host", label: t("nav.today"), icon: LayoutDashboard },
    { to: "/host/chargers", label: t("nav.chargers"), icon: PlugZap },
    { to: "/host/earnings", label: t("nav.earnings"), icon: TrendingUp },
  ];
  const activeMain = mainLinks.map(link => ({ ...link, active: link.to === "/host" || link.to === "/app" || link.to === "/admin" ? pathname.replace(/\/$/, "") === link.to : pathname.startsWith(link.to) }));
  const adminLinks: NavigationItem[] = isAdmin && role !== "admin" ? adminTabs : [];
  const accountLinks: NavigationItem[] = [
    { to: "/account", label: t("account_modes.account"), icon: UserRound },
    { to: role === "host" ? "/host/support" : "/support", label: t("nav.contact"), icon: MessageCircle },
  ];
  if (role === "driver" && !isHost) accountLinks.push({ to: "/host/new", label: t("account_modes.first_charger"), icon: Plus });
  if (role === "host") accountLinks.push({ to: "/host/new", label: t("host.add_charger"), icon: Plus });
  if (!chargingFlow && role !== "admin") accountLinks.push({ to: "/solutions", label: t("solutions.nav"), icon: Lightbulb });

  if (role === "admin" && !isAdmin) return null;

  return <>
    <SignedInNavigation modeLabel={role === "admin" ? undefined : t(role === "driver" ? "nav.switch_to_driver" : "nav.switch_to_host")} mainLinks={activeMain} adminLinks={adminLinks.map(link => ({ ...link, active: pathname === link.to }))} accountLinks={accountLinks}
      bell={<>{role !== "admin" && <Button asChild variant="ghost" size="icon" className="size-11 shrink-0 rounded-full" aria-label={t("nav.contact")} title={t("nav.contact")}><Link to={role === "host" ? "/host/support" : "/support"}><LifeBuoy className="size-5" /></Link></Button>}<NotificationBell mode={role} /></>} language={<LanguageSwitcher />} help={role === "admin" ? <Button variant="ghost" className="w-full justify-start" onClick={() => setHelpOpen(true)}><MessageCircle />{t("admin_space.help")}</Button> : <WhatsAppHelp compact />}
      modeSwitch={role === "admin" ? <><DropdownMenuItem asChild className="min-h-11 gap-3 px-3"><Link to="/app"><ArrowLeftRight />{t("nav.switch_to_driver")}</Link></DropdownMenuItem><DropdownMenuItem asChild className="min-h-11 gap-3 px-3"><Link to={isHost ? "/host" : "/host/new"}><PlugZap />{isHost ? t("nav.switch_to_host") : t("account_modes.first_charger")}</Link></DropdownMenuItem></> : both ? <DropdownMenuItem asChild className="min-h-11 gap-3 px-3"><Link to={role === "driver" ? (isHost ? "/host" : "/host/new") : "/app"}><ArrowLeftRight />{role === "driver" ? t("nav.switch_to_host") : t("nav.switch_to_driver")}</Link></DropdownMenuItem> : null}
      signOut={<DropdownMenuItem onSelect={() => void signOut()} className="min-h-11 gap-3 px-3 text-destructive focus:text-destructive"><LogOut />{t("auth.sign_out")}</DropdownMenuItem>}
    />
      <Dialog open={helpOpen} onOpenChange={setHelpOpen}><DialogContent><DialogHeader><DialogTitle>{t("admin_space.help")}</DialogTitle></DialogHeader><p className="text-sm leading-relaxed">{t("admin_space.help_line")}</p></DialogContent></Dialog>
  </>;
}
