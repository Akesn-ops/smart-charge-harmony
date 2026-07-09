import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AppHeader } from "@/components/AppHeader";

export const Route = createFileRoute("/_authenticated/host")({
  component: HostLayout,
});

function HostLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader role="host" />
      <Outlet />
    </div>
  );
}
