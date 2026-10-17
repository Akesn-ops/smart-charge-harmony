import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { LogOut, MapPin, Route, History, Wallet, LayoutDashboard, PlugZap, CalendarDays, TrendingUp, UserRound, Sparkles, MessageCircle, ClipboardCheck, Inbox, Users, Settings, ArrowLeftRight, Plus, Lightbulb } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMyRoles } from "@/hooks/useMyRoles";
import { WhatsAppHelp } from "@/components/Support";
import { chooseRole } from "@/lib/roles.functions";
import { useQuery } from "@tanstack/react-query";
import { adminSupportCounts } from "@/lib/support.functions";
import { adminPendingChargerCount } from "@/lib/chargers.functions";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { HostProposal } from "@/components/HostProposal";
import { NotificationBell } from "@/components/NotificationBell";
import { SignedInNavigation, type NavigationItem } from "@/components/SignedInNavigation";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";

export function AppHeader({ role }: { role: "driver" | "host" }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const qc = useQueryClient();
  const [hostingOpen, setHostingOpen] = useState(false);
  const chargingFlow = pathname === "/app" || pathname === "/app/" || /^\/app\/(sessions|reservations|chargers)(\/|$)/.test(pathname);
  const { data: roles } = useMyRoles();
  const isHost = roles?.includes("host") ?? false;
  const chooseFn = useServerFn(chooseRole);
  const isAdmin = roles?.includes("admin") ?? false;
  const countFn = useServerFn(adminSupportCounts);
  const { data: inbox } = useQuery({ queryKey: ["admin-support-count"], queryFn: () => countFn(), enabled: isAdmin, refetchInterval: 60_000 });
  const pendingFn = useServerFn(adminPendingChargerCount);
  const { data: pending } = useQuery({ queryKey: ["admin-pending-count"], queryFn: () => pendingFn(), enabled: isAdmin, refetchInterval: 60_000 });
  const becomeHost = useMutation({
    mutationFn: () => chooseFn({ data: { role: "host" } }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["my-roles"] });
      void navigate({ to: "/host" });
    },
  });

  const signOut = async () => {
    await supabase.auth.signOut();
    void navigate({ to: "/" });
  };

  const hash = useRouterState({ select: (s) => s.location.hash });
  const mainLinks: NavigationItem[] = role === "driver" ? [
    { to: "/app", label: t("nav.explore"), icon: MapPin },
    { to: "/app/trip", label: t("nav.trip"), icon: Route },
    { to: "/app/history", label: t("nav.history"), icon: History },
    { to: "/app/wallet", label: t("nav.wallet"), icon: Wallet },
  ] : [
    { to: "/host", label: t("nav.dashboard"), icon: LayoutDashboard },
    { to: "/host", hash: "host-chargers", label: t("nav.chargers"), icon: PlugZap },
    { to: "/host/reservations", label: t("nav.reservations"), icon: CalendarDays },
    { to: "/host/earnings", label: t("nav.earnings"), icon: TrendingUp },
  ];
  const activeMain = mainLinks.map(link => ({ ...link, active: (pathname.replace(/\/$/, "") === link.to) && (link.hash ? hash === link.hash : hash !== "host-chargers") }));
  const adminLinks: NavigationItem[] = isAdmin ? [
    { to: "/admin", label: t("admin_overview.nav"), icon: LayoutDashboard },
    { to: "/admin/chargers", label: t("admin.nav"), icon: ClipboardCheck, count: pending?.pending },
    { to: "/admin/support", label: t("contact.inbox"), icon: Inbox, count: inbox?.open },
    { to: "/admin/leads", label: t("host_lead.nav"), icon: Users },
    { to: "/admin/growth", label: t("growth.nav"), icon: TrendingUp },
    { to: "/admin/payments", label: t("host.dash_payments"), icon: Wallet },
    { to: "/admin/settings", label: t("admin_settings.nav"), icon: Settings },
  ] : [];
  const accountLinks: NavigationItem[] = [
    { to: "/app/profile", label: t("nav.profile"), icon: UserRound },
    { to: "/app/ai", label: t("driver.ask_ai"), icon: Sparkles },
    { to: "/support", label: t("nav.contact"), icon: MessageCircle },
  ];
  if (role === "host") accountLinks.push({ to: "/host/new", label: t("host.add_charger"), icon: Plus });
  if (!chargingFlow) accountLinks.push({ to: "/solutions", label: t("solutions.nav"), icon: Lightbulb });

  return <>
    <SignedInNavigation mainLinks={activeMain} adminLinks={adminLinks.map(link => ({ ...link, active: pathname === link.to }))} accountLinks={accountLinks}
      bell={<NotificationBell />} language={<LanguageSwitcher />} help={<WhatsAppHelp compact />}
      modeSwitch={role === "driver" && !isHost ? (
        <DropdownMenuItem disabled={!roles || becomeHost.isPending} onSelect={() => setHostingOpen(true)} className="min-h-11 gap-3 px-3"><ArrowLeftRight />{t("nav.become_host")}</DropdownMenuItem>
      ) : (
        <DropdownMenuItem asChild className="min-h-11 gap-3 px-3"><Link to={role === "driver" ? "/host" : "/app"}><ArrowLeftRight />{role === "driver" ? t("nav.switch_to_host") : t("nav.switch_to_driver")}</Link></DropdownMenuItem>
      )}
      signOut={<DropdownMenuItem onSelect={() => void signOut()} className="min-h-11 gap-3 px-3 text-destructive focus:text-destructive"><LogOut />{t("auth.sign_out")}</DropdownMenuItem>}
    />
      <Dialog open={hostingOpen} onOpenChange={setHostingOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t("nav.become_host")}</DialogTitle></DialogHeader>
          <Button disabled={becomeHost.isPending} onClick={() => becomeHost.mutate()}>{t("solutions.have_charger")}</Button>
          {!chargingFlow && <HostProposal />}
        </DialogContent>
      </Dialog>
  </>;
}
