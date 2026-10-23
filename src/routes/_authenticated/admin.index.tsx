import { createFileRoute } from "@tanstack/react-router";
import { APP_NAME } from "@/lib/brand";
import { AdminTodo } from "@/components/admin/AdminTodo";
export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({ meta: [{ title: `To do | ${APP_NAME} admin` }, { name: "description", content: "Charger reviews, support replies and host calls waiting for an administrator." }, { property: "og:title", content: `To do | ${APP_NAME} admin` }, { property: "og:description", content: "Pending charger reviews, support messages and host leads." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: AdminTodo,
});
