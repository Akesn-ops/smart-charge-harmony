import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listHostEarnings, getWallet } from "@/lib/sessions.functions";
import { TrendingUp } from "lucide-react";

export const Route = createFileRoute("/_authenticated/host/earnings")({
  component: HostEarnings;
});
