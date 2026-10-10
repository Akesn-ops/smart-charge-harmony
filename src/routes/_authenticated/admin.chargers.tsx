import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { listPendingChargers, listRereviewChargers, markChargerReviewed, reviewCharger } from "@/lib/chargers.functions";
import { formatDateTime } from "@/lib/format-date";
import { formatUsd } from "@/lib/country";
import { AppHeader } from "@/components/AppHeader";
import { useNotificationTarget } from "@/hooks/useNotificationTarget";
import { APP_NAME } from "@/lib/brand";
import { friendlyError } from "@/lib/errors";

export const Route = createFileRoute("/_authenticated/admin/chargers")({
  head: () => ({
    meta: [
      { title: `Chargers awaiting approval | ${APP_NAME}` },
      { name: "description", content: "Admin review queue: approve or reject new charger listings before they appear on the map." },
      { property: "og:title", content: `Chargers awaiting approval | ${APP_NAME}` },
      { property: "og:description", content: "Approve or reject new charger listings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminChargers,
});

function AdminChargers() {
  const { t } = useTranslation();
  const listFn = useServerFn(listPendingChargers);
  const q = useQuery({ queryKey: ["admin-pending-chargers"], queryFn: () => listFn(), retry: false });
  useNotificationTarget(q.data);
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader role="host" />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
        <h1 className="font-display text-3xl font-extrabold uppercase">{t("admin.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("admin.subtitle")}</p>
        {q.isError && <p className="mt-6 rounded-2xl border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">{t("admin.not_admin")}</p>}
        {q.data && q.data.length === 0 && <p className="mt-6 rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">{t("admin.empty")}</p>}
        <div className="mt-6 space-y-4">
          {q.data?.map((c) => <Row key={c.id} c={c} onDone={() => void q.refetch()} />)}
        </div>
        <RereviewList />
      </main>
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function Row({ c, onDone }: { c: any; onDone: () => void }) {
  const { t } = useTranslation();
  const [reason, setReason] = useState("");
  const fn = useServerFn(reviewCharger);
  const m = useMutation({
    mutationFn: (decision: "approved" | "rejected") => fn({ data: { id: c.id, decision, reason: reason || undefined } }),
    onSuccess: (_, d) => {
      toast.success(d === "approved" ? t("admin.approved") : t("admin.rejected"));
      onDone();
    },
    onError: (e) => toast.error(friendlyError(e, t)),
  });
  return (
    <div data-notification-id={c.id} className="grid gap-4 rounded-2xl border border-border bg-card p-4 sm:grid-cols-[160px_1fr]">
      {c.photo ? <img src={c.photo} alt={c.name} loading="lazy" decoding="async" width={640} height={320} className="h-40 w-full rounded-xl object-cover" /> : <div className="grid h-40 place-items-center rounded-xl bg-muted text-xs text-muted-foreground">{t("admin.no_photo")}</div>}
      <div>
        <div className="font-display text-lg font-extrabold uppercase">{c.name}</div>
        <div className="text-xs text-muted-foreground">{c.address} · {c.city}</div>
        <div className="mt-1 font-mono text-xs" dir="ltr">{c.power_kw} kW · {c.connector.toUpperCase()} · {formatUsd(c.price_per_kwh)}/kWh · {c.latitude.toFixed(5)}, {c.longitude.toFixed(5)}</div>
        {c.description && <p className="mt-2 text-sm">{c.description}</p>}
        <a className="mt-1 inline-block text-xs text-primary underline" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps?q=${c.latitude},${c.longitude}`}>{t("admin.open_map")}</a>
        <textarea aria-label={t("admin.reason_ph")} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t("admin.reason_ph")} rows={2} className="mt-3 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none" />
        <div className="mt-2 flex gap-2">
          <button onClick={() => m.mutate("approved")} disabled={m.isPending} className="rounded-xl bg-success px-4 py-2 font-mono text-[10px] font-bold uppercase text-primary-foreground disabled:opacity-50">{t("admin.approve")}</button>
          <button onClick={() => m.mutate("rejected")} disabled={m.isPending || reason.trim().length < 3} className="rounded-xl bg-destructive px-4 py-2 font-mono text-[10px] font-bold uppercase text-destructive-foreground disabled:opacity-50">{t("admin.reject")}</button>
        </div>
      </div>
    </div>
  );
}

type RereviewCharger = Awaited<ReturnType<typeof listRereviewChargers>>[number];

function RereviewList() {
  const { t } = useTranslation();
  const listFn = useServerFn(listRereviewChargers);
  const q = useQuery({ queryKey: ["admin-rereview-chargers"], queryFn: () => listFn(), retry: false });
  if (q.isError || !q.data) return null;
  return (
    <section className="mt-10" aria-labelledby="rereview-title">
      <h2 id="rereview-title" className="font-display text-xl font-extrabold uppercase">{t("admin.rereview_title")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t("admin.rereview_subtitle")}</p>
      {q.data.length === 0 && <p className="mt-4 rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">{t("admin.rereview_empty")}</p>}
      <div className="mt-4 space-y-4">
        {q.data.map((c) => <RereviewRow key={c.id} c={c} onDone={() => void q.refetch()} />)}
      </div>
    </section>
  );
}

function RereviewRow({ c, onDone }: { c: RereviewCharger; onDone: () => void }) {
  const { t } = useTranslation();
  const fn = useServerFn(markChargerReviewed);
  const m = useMutation({
    mutationFn: () => fn({ data: { id: c.id } }),
    onSuccess: () => {
      toast.success(t("admin.rereview_done"));
      onDone();
    },
    onError: (e) => toast.error(friendlyError(e, t)),
  });
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="font-display text-lg font-extrabold uppercase">{c.name}</div>
      <div className="text-xs text-muted-foreground">{c.address} · {c.city}</div>
      <div className="mt-1 font-mono text-xs" dir="ltr">{c.power_kw} kW · {c.connector.toUpperCase()} · {formatUsd(c.price_per_kwh)}/kWh</div>
      <p className="mt-2 text-sm font-semibold">{t("admin.rereview_changed")}</p>
      <p className="text-xs text-muted-foreground">{formatDateTime(c.needs_rereview_at)}</p>
      {c.photos.length > 0 ? (
        <div className="mt-3 flex gap-2 overflow-x-auto">
          {c.photos.map((url) => <img key={url} src={url} alt={c.name} loading="lazy" decoding="async" width={160} height={120} className="h-28 w-40 shrink-0 rounded-xl object-cover" />)}
        </div>
      ) : (
        <p className="mt-3 text-xs text-muted-foreground">{t("admin.no_photo")}</p>
      )}
      {c.access_note && <p className="mt-3 whitespace-pre-line rounded-xl bg-muted p-3 text-sm">{c.access_note}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Link to="/chargers/$id" params={{ id: c.id }} target="_blank" rel="noopener noreferrer" className="text-xs text-primary underline">{t("admin.rereview_open")}</Link>
        <button onClick={() => m.mutate()} disabled={m.isPending} className="min-h-11 rounded-xl bg-success px-4 py-2 font-mono text-[10px] font-bold uppercase text-primary-foreground disabled:opacity-50">{t("admin.rereview_mark")}</button>
      </div>
    </div>
  );
}
