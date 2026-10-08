import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { useMyRoles } from "@/hooks/useMyRoles";
import { chooseRole } from "@/lib/roles.functions";
import { AppHeader } from "@/components/AppHeader";
import { DemoBanner } from "@/components/DemoBanner";
import { useRealtimeNotifications } from "@/hooks/useRealtimeNotifications";
import { HostProposal } from "@/components/HostProposal";

export const Route = createFileRoute("/_authenticated/host")({
  component: HostLayout,
});

function HostLayout() {
  const { data: roles } = useMyRoles();
  if (roles && !roles.includes("host")) return <NotHost />;
  return <HostShell />;
}

function HostShell() {
  useRealtimeNotifications("host");
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader role="host" />
      <DemoBanner />
      <Outlet />
    </div>
  );
}

function NotHost() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const chooseFn = useServerFn(chooseRole);
  const become = useMutation({
    mutationFn: () => chooseFn({ data: { role: "host" } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-roles"] }),
  });
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader role="driver" />
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-extrabold uppercase">{t("nav.become_host_title")}</h1>
        <p className="mt-3 text-sm text-muted-foreground">{t("nav.become_host_body")}</p>
        <div className="mt-6 flex justify-center gap-2">
          <button onClick={() => become.mutate()} disabled={become.isPending} className="rounded-2xl bg-primary px-4 py-2 font-display font-extrabold uppercase text-primary-foreground disabled:opacity-50">
            {t("nav.become_host")}
          </button>
          <button onClick={() => void navigate({ to: "/app" })} className="rounded-2xl border border-border px-4 py-2 font-mono text-xs font-bold uppercase">
            {t("nav.switch_to_driver")}
          </button>
        </div>
        <HostProposal />
      </main>
    </div>
  );
}
