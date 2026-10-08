import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AppHeader } from "@/components/AppHeader";
import { DemoBanner } from "@/components/DemoBanner";
import { useRealtimeNotifications } from "@/hooks/useRealtimeNotifications";
import { PowerNotifications } from "@/components/PowerNotifications";

export const Route = createFileRoute("/_authenticated/app")({
  component: DriverLayout,
});

function DriverLayout() {
  useRealtimeNotifications("driver");
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader role="driver" />
      <DemoBanner />
      <PowerNotifications />
      <Outlet />
    </div>
  );
}
