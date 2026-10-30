import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ChevronRight, Clock, Pencil, Printer, QrCode } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { getHostChargers, toggleChargerAvailability } from "@/lib/chargers.functions";
import { getHostSetup } from "@/lib/host-kit.functions";
import { PowerStatusEditor } from "@/components/PowerStatus";
import { PaymentMethodsEditor } from "@/components/PaymentMethods";
import { SetupChecklist, ShareChargerCard } from "@/components/HostKit";
import { useMyReferralCode } from "@/components/ShareLink";
import { usePowerStatuses } from "@/hooks/usePowerStatuses";
import { ApprovalChip } from "@/components/HostChargerParts";
import { DetailSkeleton } from "@/components/ListSkeleton";
import { LoadError } from "@/components/LoadError";
import { COUNTRIES, formatUsd } from "@/lib/country";
import { friendlyError } from "@/lib/errors";
import { APP_NAME } from "@/lib/brand";

export const Route = createFileRoute("/_authenticated/host/chargers/$id/")({
  head: () => ({
    meta: [
      { title: `Manage charger | ${APP_NAME}` },
      { name: "description", content: "Power status, payment methods, opening hours, editing, QR, sticker and sharing for one of your chargers." },
      { property: "og:title", content: `Manage charger | ${APP_NAME}` },
      { property: "og:description", content: "Power status, payment methods, hours, editing, QR, sticker and sharing for your charger." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HostChargerPage,
});

function HostChargerPage() {
  const { id } = Route.useParams();
  const { t } = useTranslation();
  const listFn = useServerFn(getHostChargers);
  const q = useQuery({ queryKey: ["host-chargers"], queryFn: () => listFn() });
  const setupFn = useServerFn(getHostSetup);
  const { data: setup = [] } = useQuery({ queryKey: ["host-setup"], queryFn: () => setupFn() });
  const { data: shareCode } = useMyReferralCode();
  const { reports, now } = usePowerStatuses();
  const toggleFn = useServerFn(toggleChargerAvailability);
  const toggle = useMutation({
    mutationFn: (is_available: boolean) => toggleFn({ data: { id, is_available } }),
    onSuccess: (_, v) => { toast.success(v ? t("host.charger_enabled") : t("host.charger_disabled")); void q.refetch(); },
    onError: (err) => toast.error(friendlyError(err, t)),
  });
  const c = q.data?.find((x) => x.id === id);

  useEffect(() => {
    // Setup checklist links point at sections on this page.
    const target = c ? window.location.hash.slice(1) : "";
    if (target) document.getElementById(target)?.scrollIntoView({ block: "start" });
  }, [c]);

  if (q.isPending) return <DetailSkeleton label={t("common.loading")} />;
  if (q.isError) return <main className="mx-auto w-full max-w-3xl px-4 py-6"><LoadError error={q.error} onRetry={() => void q.refetch()} /></main>;
  if (!c) return <main className="mx-auto w-full max-w-3xl px-4 py-6"><LoadError error={new Error("Charger not found")} onRetry={() => void q.refetch()} /></main>;
  const tz = COUNTRIES[c.country]?.timeZone;

  return (
    <main className="host-calm mx-auto w-full max-w-3xl flex-1 px-4 py-5 sm:px-6">
      <Button asChild variant="ghost" className="-ms-3 min-h-11"><Link to="/host/chargers"><ArrowLeft className="size-4 rtl:-scale-x-100" />{t("host.my_chargers")}</Link></Button>
      {c.photo_url && <img src={c.photo_url} alt={c.name} width={720} height={405} className="mt-2 aspect-[16/9] w-full rounded-lg object-cover" />}
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h1 className="break-words font-display text-2xl font-bold leading-snug">{c.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground"><bdi dir="ltr">{c.power_kw} kW · {c.connector.toUpperCase()} · {formatUsd(c.price_per_kwh)}/kWh</bdi></p>
          <div className="mt-2"><ApprovalChip status={c.approval_status} /></div>
          {c.approval_status === "pending" && <p className="mt-2 text-sm text-muted-foreground">{t("host_flow.next_step")}</p>}
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
          <span>{c.is_available ? t("host.on") : t("host.off")}</span>
          <Switch checked={c.is_available} disabled={toggle.isPending} onCheckedChange={(v) => toggle.mutate(v)} aria-label={c.is_available ? t("host.on") : t("host.off")} />
        </label>
      </div>
      {c.approval_status === "rejected" && <div className="mt-4 rounded-lg border border-destructive/40 bg-destructive/10 p-3">
        {c.rejection_reason && <p className="break-words text-sm font-medium text-destructive">{t("verify.reason")}: {c.rejection_reason}</p>}
        <Button asChild variant="destructive" className="mt-3 min-h-12 w-full"><Link to="/host/chargers/$id/edit" params={{ id }}><Pencil className="size-4" />{t("verify.fix_resubmit")}</Link></Button>
      </div>}

      <SetupChecklist chargerId={c.id} approvalStatus={c.approval_status} facts={setup.find((f) => f.id === c.id)} power={reports.get(c.id)} timeZone={tz} now={now} hideWhenComplete />

      <section id={`power-${c.id}`} className="mt-6 scroll-mt-24 border-t border-border pt-5">
        <PowerStatusEditor chargerId={c.id} timeZone={tz} />
      </section>
      <section id={`payments-${c.id}`} className="mt-6 scroll-mt-24">
        <PaymentMethodsEditor chargerId={c.id} />
      </section>

      <nav aria-label={t("host_flow.settings")} className="mt-6 divide-y divide-border rounded-lg border border-border bg-card">
        <Row to="/host/chargers/$id/edit" id={id} icon={<Pencil className="size-5" />} label={t("host.form.edit_location")} />
        <Row to="/host/chargers/$id/edit" id={id} hash="hours-title" icon={<Clock className="size-5" />} label={t("hours.title")} />
        <Row to="/host/chargers/$id/qr" id={id} icon={<QrCode className="size-5" />} label={t("host.view_qr")} />
        <Row to="/host/chargers/$id/sticker" id={id} icon={<Printer className="size-5" />} label={t("host_kit.print_sticker")} />
      </nav>

      {c.approval_status === "approved" && shareCode && <ShareChargerCard chargerId={c.id} name={c.name} shareCode={shareCode} />}
    </main>
  );
}

function Row({ to, id, hash, icon, label }: { to: "/host/chargers/$id/edit" | "/host/chargers/$id/qr" | "/host/chargers/$id/sticker"; id: string; hash?: string; icon: React.ReactNode; label: string }) {
  return (
    <Link to={to} params={{ id }} hash={hash} className="flex min-h-14 items-center gap-3 px-4 text-base font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring">
      <span className="text-muted-foreground">{icon}</span>
      <span className="min-w-0 flex-1">{label}</span>
      <ChevronRight className="size-5 text-muted-foreground rtl:-scale-x-100" aria-hidden />
    </Link>
  );
}
