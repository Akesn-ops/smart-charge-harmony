import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/_authenticated/admin/growth")({
  beforeLoad: ({ location }) => { throw redirect({ href: "/admin/network" + location.searchStr, replace: true }); },
});
