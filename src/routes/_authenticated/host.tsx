import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AppHeader } from "@/components/AppHeader";
import { DemoBanner } from "@/components/DemoBanner";
import { useRealtimeNotifications } from "@/hooks/useRealtimeNotifications";

export const Route = createFileRoute("/_authenticated/host")({
  component: HostLayout,
});

function HostLayout() {
  useRealtimeNotifications("host");
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader role="host" />
      <DemoBanner />
      <Outlet />
    </div>
  );
}
