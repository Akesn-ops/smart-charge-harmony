import { createFileRoute, Outlet, Link, useRouterState } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useMyRoles } from "@/hooks/useMyRoles";
import { AppHeader } from "@/components/AppHeader";
import { useRealtimeNotifications } from "@/hooks/useRealtimeNotifications";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/Logo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { LoadError } from "@/components/LoadError";

export const Route = createFileRoute("/_authenticated/host")({ component: HostLayout });

function HostLayout() {
  const roles = useMyRoles();
  const path = useRouterState({ select: s => s.location.pathname });
  const { t } = useTranslation();
  if (roles.isError) return <LoadError error={roles.error} onRetry={() => void roles.refetch()} />;
  if (!roles.data) return <p role="status" className="p-8 text-center">{t("common.loading")}</p>;
  if (roles.data.includes("host")) return <HostShell />;
  // First-time hosts can register, but no host dashboard/data mounts until the server grants hosting.
  return <div className="flex min-h-screen flex-col bg-background">
    <header className="border-b border-border"><div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4"><Logo /><LanguageSwitcher /></div></header>
    {path.replace(/\/$/, "") === "/host/new" ? <Outlet /> : <main className="mx-auto w-full max-w-md space-y-6 px-4 py-10">
      <h1 className="font-display text-3xl font-bold">{t("account_modes.first_charger")}</h1>
      <Button asChild className="min-h-12 w-full"><Link to="/host/new">{t("account_modes.first_charger")}</Link></Button>
      <Button asChild variant="outline" className="min-h-12 w-full"><Link to="/account">{t("account_modes.account")}</Link></Button>
    </main>}
  </div>;
}

function HostShell() {
  useRealtimeNotifications("host");
  return <div className="flex min-h-screen flex-col bg-background"><AppHeader role="host" /><Outlet /></div>;
}
