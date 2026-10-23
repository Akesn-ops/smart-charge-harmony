import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AppHeader } from "@/components/AppHeader";
import { useMyRoles } from "@/hooks/useMyRoles";
import { isAdminRole } from "@/lib/admin-navigation";

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async ({ context }) => {
    const { data, error } = await supabase.rpc("has_role", { _user_id: context.user.id, _role: "admin" });
    if (error || data !== true) throw redirect({ to: "/app", replace: true });
  },
  pendingComponent: () => null,
  component: AdminLayout,
});

function AdminLayout() {
  const { data: roles } = useMyRoles();
  if (!isAdminRole(roles)) return null;
  return <div className="admin-space flex min-h-screen flex-col bg-background"><AppHeader role="admin" /><Outlet /></div>;
}