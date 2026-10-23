import { createFileRoute } from "@tanstack/react-router";
import { APP_NAME } from "@/lib/brand";
import { AdminNetwork } from "@/components/admin/AdminNetwork";
export const Route = createFileRoute("/_authenticated/admin/network")({
  head: () => ({ meta: [{ title: `Network | ${APP_NAME} admin` }, { name: "description", content: "Read-only network overview, growth and recorded payments." }, { property: "og:title", content: `Network | ${APP_NAME} admin` }, { property: "og:description", content: "Daily charging network numbers, growth and payments." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: AdminNetwork,
});