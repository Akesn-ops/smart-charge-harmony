import { createFileRoute } from "@tanstack/react-router";
import { MyRequests } from "./app.support";
import { APP_NAME } from "@/lib/brand";

export const Route = createFileRoute("/_authenticated/host/support")({
  head: () => ({ meta: [
    { title: `Host support | ${APP_NAME}` },
    { name: "description", content: "Read and reply to your Wasla support requests in host mode." },
    { property: "og:title", content: `Host support | ${APP_NAME}` },
    { property: "og:description", content: "Read and reply to your Wasla support requests in host mode." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: MyRequests,
});