import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/Logo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { WalletBadge } from "@/components/WalletBadge";
import { LogOut } from "lucide-react";
import type { ReactNode } from "react";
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

  const links: { to: string; label: string }[] =
    role === "driver"
      ? [
          { to: "/app", label: t("nav.explore") },
          { to: "/app/trip", label: t("nav.trip") },
          { to: "/app/history", label: t("nav.history") },
          { to: "/app/wallet", label: t("nav.wallet") },
          { to: "/app/profile", label: t("nav.profile") },
          { to: "/app/ai", label: t("driver.ask_ai") },
          { to: "/support", label: t("nav.contact") },
        ]
      : [
          { to: "/host", label: t("nav.dashboard") },
          { to: "/host/reservations", label: t("nav.reservations") },
          { to: "/host/earnings", label: t("nav.earnings") },
          { to: "/host/new", label: t("host.add_charger") },
          { to: "/support", label: t("nav.contact") },
        ];

  if (isAdmin) links.push({ to: "/admin", label: t("admin_overview.nav") }, { to: "/admin/growth", label: t("growth.nav") }, { to: "/admin/payments", label: t("host.dash_payments") }, { to: "/admin/leads", label: t("host_lead.nav") }, { to: "/admin/settings", label: t("admin_settings.nav") });

  if (!chargingFlow) links.push({ to: "/solutions", label: t("solutions.nav") });

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-4">
        <div className="flex max-w-full flex-wrap items-center gap-2">
          <Logo />
          <nav aria-label={t("nav.explore")} className="hidden xl:flex gap-1">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} active={pathname === l.to}>
                {l.label}
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="flex max-w-full flex-wrap items-center gap-2">
          {roles?.includes("admin") && (
            <Link to="/admin/chargers" className="hidden min-h-11 items-center rounded-2xl border border-border bg-surface px-3 py-1.5 font-mono text-[10px] font-bold uppercase hover:border-primary hover:text-primary xl:inline-flex">
              {t("admin.nav")}
            </Link>
          )}
          {isAdmin && (
            <Link to="/admin/support" className="hidden items-center gap-1.5 rounded-2xl border border-border bg-surface px-3 py-1.5 font-mono text-[10px] font-bold uppercase hover:border-primary hover:text-primary xl:inline-flex">
              {t("contact.inbox")}
              {(inbox?.open ?? 0) > 0 && <span className="rounded-full bg-destructive px-1.5 text-[9px] text-destructive-foreground">{inbox?.open}</span>}
            </Link>
          )}
          <NotificationBell />
          <WhatsAppHelp compact />
          <WalletBadge />
          <LanguageSwitcher />
          {role === "driver" && !isHost ? (
            <Button variant="outline"
              type="button"
              onClick={() => setHostingOpen(true)}
              disabled={!roles || becomeHost.isPending}
              className="min-h-11 rounded-2xl border border-border bg-surface px-3 py-1.5 font-mono text-[10px] font-bold uppercase text-foreground hover:border-primary hover:text-primary transition-colors disabled:opacity-50"
            >
              {t("nav.become_host")}
            </Button>
          ) : (
          <Link
            to={role === "driver" ? "/host" : "/app"}
            className="inline-flex min-h-11 items-center rounded-2xl border border-border bg-surface px-3 py-1.5 font-mono text-[10px] font-bold uppercase text-foreground hover:border-primary hover:text-primary transition-colors"
          >
            {role === "driver" ? t("nav.switch_to_host") : t("nav.switch_to_driver")}
          </Link>
          )}
          <Button variant="outline" size="icon"
            onClick={signOut}
            aria-label={t("auth.sign_out")}
            className="min-h-11 min-w-11 rounded-lg bg-surface text-foreground hover:bg-destructive hover:text-destructive-foreground"
          >
            <LogOut className="size-4" />
          </Button>
        </div>
      </div>
      <nav aria-label={t("nav.explore")} className="flex gap-1 overflow-x-auto border-t border-border px-3 py-1 xl:hidden">
        {links.map((l) => <NavLink key={l.to} to={l.to} active={pathname === l.to || (l.to === "/app" && pathname === "/app/")}>{l.label}</NavLink>)}
        {isAdmin && (
          <>
            <NavLink to="/admin/chargers" active={pathname === "/admin/chargers"}>
              {t("admin.nav")}
              {(pending?.pending ?? 0) > 0 && <span className="ml-1 rounded-full bg-destructive px-1.5 text-[9px] text-destructive-foreground">{pending?.pending}</span>}
            </NavLink>
            <NavLink to="/admin/support" active={pathname === "/admin/support"}>
              {t("contact.inbox")}
              {(inbox?.open ?? 0) > 0 && <span className="ml-1 rounded-full bg-destructive px-1.5 text-[9px] text-destructive-foreground">{inbox?.open}</span>}
            </NavLink>
          </>
        )}
      </nav>
      <Dialog open={hostingOpen} onOpenChange={setHostingOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t("nav.become_host")}</DialogTitle></DialogHeader>
          <Button disabled={becomeHost.isPending} onClick={() => becomeHost.mutate()}>{t("solutions.have_charger")}</Button>
          {!chargingFlow && <HostProposal />}
        </DialogContent>
      </Dialog>
    </header>
  );
}

function NavLink({ to, active, children }: { to: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      to={to}
      className={`inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-md px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-tight transition-colors ${active ? "bg-primary text-primary-foreground" : "text-foreground hover:text-primary"}`}
    >
      {children}
    </Link>
  );
}
