import { createFileRoute, redirect } from "@tanstack/react-router";
import { adminDestination } from "@/lib/admin-navigation";
export const Route = createFileRoute("/_authenticated/admin/payments")({
  beforeLoad: ({ location }) => { throw redirect({ href: adminDestination("/admin/payments") + location.searchStr, replace: true }); },
});
