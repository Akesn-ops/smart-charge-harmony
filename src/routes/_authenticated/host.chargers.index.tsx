import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { ChevronRight, Plus, PlugZap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { getHostChargers, toggleChargerAvailability } from "@/lib/chargers.functions";
import { PowerStatusLine } from "@/components/PowerStatus";
import { usePowerStatuses } from "@/hooks/usePowerStatuses";
import { ApprovalChip } from "@/components/HostChargerParts";
import { ListSkeleton } from "@/components/ListSkeleton";
import { LoadError } from "@/components/LoadError";
import { EmptyState } from "@/components/EmptyState";
import { COUNTRIES } from "@/lib/country";
import { friendlyError } from "@/lib/errors";
import { APP_NAME } from "@/lib/brand";

export const Route = createFileRoute("/_authenticated/host/chargers/")({
  head: () => ({
    meta: [
      { title: `My chargers | ${APP_NAME}` },
      { name: "description", content: "All your charging points with their review status, power status and an on/off switch." },
      { property: "og:title", content: `My chargers | ${APP_NAME}` },
      { property: "og:description", content: "All your charging points with review status, power status and on/off switch." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HostChargers,
});

function HostChargers() {
  const { t } = useTranslation();
  const listFn = useServerFn(getHostChargers);
  const q = useQuery({ queryKey: ["host-chargers"], queryFn: () => listFn() });
  const { reports, now } = usePowerStatuses();
  const toggleFn = useServerFn(toggleChargerAvailability);
  const toggle = useMutation({
    mutationFn: ({ id, is_available }: { id: string; is_available: boolean }) => toggleFn({ data: { id, is_available } }),
    onSuccess: (_, v) => { toast.success(v.is_available ? t("host.charger_enabled") : t("host.charger_disabled")); void q.refetch(); },
    onError: (err) => toast.error(friendlyError(err, t)),
  });

  return (
    <main className="host-calm mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h1 className="font-display text-2xl font-bold sm:text-3xl">{t("host.my_chargers")}</h1>
        <Button asChild className="min-h-11"><Link to="/host/new"><Plus className="size-4" /><span className="max-sm:sr-only">{t("host.add_charger")}</span></Link></Button>
      </div>
      <div className="mt-5">
        {q.isPending ? <ListSkeleton rows={2} /> : q.isError ? <LoadError error={q.error} onRetry={() => void q.refetch()} /> : q.data.length === 0 ? (
          <EmptyState icon={PlugZap} text={t("host.no_chargers")} action={<Button asChild className="min-h-12 w-full"><Link to="/host/new">{t("host.add_charger")}</Link></Button>} />
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {q.data.map((c) => (
              <li key={c.id} className="overflow-hidden rounded-lg border border-border bg-card">
                <Link to="/host/chargers/$id" params={{ id: c.id }} className="grid grid-cols-[72px_minmax(0,1fr)_auto] items-center gap-3 p-3 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring">
                  {c.photo_url ? <img src={c.photo_url} alt="" loading="lazy" width={72} height={72} className="size-[72px] rounded-md object-cover" /> : <span className="grid size-[72px] place-items-center rounded-md bg-muted"><PlugZap className="size-6 text-muted-foreground" /></span>}
                  <span className="min-w-0 space-y-1">
                    <span className="block break-words font-display text-base font-semibold leading-snug">{c.name}</span>
                    <ApprovalChip status={c.approval_status} />
                    <span className="block text-sm"><PowerStatusLine report={reports.get(c.id)} now={now} timeZone={COUNTRIES[c.country]?.timeZone} /></span>
                  </span>
                  <ChevronRight className="size-5 text-muted-foreground rtl:-scale-x-100" aria-hidden />
                </Link>
                <label className="flex min-h-12 items-center justify-between gap-3 border-t border-border px-3 text-sm font-medium">
                  <span>{c.is_available ? t("host.on") : t("host.off")}</span>
                  <Switch checked={c.is_available} disabled={toggle.isPending} onCheckedChange={(v) => toggle.mutate({ id: c.id, is_available: v })} aria-label={`${c.name}: ${c.is_available ? t("host.on") : t("host.off")}`} />
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
