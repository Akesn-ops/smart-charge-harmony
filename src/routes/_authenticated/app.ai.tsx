import { createFileRoute, redirect } from "@tanstack/react-router";

// The separate AI chat was merged into Help & Support; old links keep working.
export const Route = createFileRoute("/_authenticated/app/ai")({
  beforeLoad: () => {
    throw redirect({ to: "/support", replace: true });
  },
});
