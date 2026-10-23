import { createFileRoute, redirect } from "@tanstack/react-router";
import { adminDestination } from "@/lib/admin-navigation";
export const Route = createFileRoute("/_authenticated/admin/support")({
  beforeLoad: ({ location }) => { throw redirect({ href: adminDestination("/admin/support") + location.searchStr, replace: true }); },
});
