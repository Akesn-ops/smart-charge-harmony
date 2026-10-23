import { createFileRoute, redirect } from "@tanstack/react-router";
import { adminDestination } from "@/lib/admin-navigation";
export const Route = createFileRoute("/_authenticated/admin/leads")({
  beforeLoad: ({ location }) => { throw redirect({ href: adminDestination("/admin/leads") + location.searchStr, replace: true }); },
});
