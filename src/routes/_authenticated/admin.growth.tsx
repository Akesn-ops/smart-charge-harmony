import { createFileRoute, redirect } from "@tanstack/react-router";
import { adminDestination } from "@/lib/admin-navigation";
export const Route = createFileRoute("/_authenticated/admin/growth")({
  beforeLoad: ({ location }) => { throw redirect({ href: adminDestination("/admin/growth") + location.searchStr, replace: true }); },
});
