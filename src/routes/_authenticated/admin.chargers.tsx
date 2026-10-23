import { createFileRoute, redirect } from "@tanstack/react-router";
import { adminDestination } from "@/lib/admin-navigation";
export const Route = createFileRoute("/_authenticated/admin/chargers")({
  beforeLoad: ({ location }) => { throw redirect({ href: adminDestination("/admin/chargers") + location.searchStr, replace: true }); },
});
