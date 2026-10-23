import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/_authenticated/admin/support")({
  beforeLoad: ({ location }) => { throw redirect({ href: "/admin" + location.searchStr, replace: true }); },
});
