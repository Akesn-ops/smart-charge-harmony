import { createFileRoute } from "@tanstack/react-router";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Download, MapPin, MessageCircle, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppHeader } from "@/components/AppHeader";
import { useCountry } from "@/components/CountryProvider";
import { adminExportHostLeads, adminListHostLeads, adminUpdateHostLead } from "@/lib/host-leads.functions";
import { HOST_LEAD_STATUSES, type HostLeadStatus } from "@/lib/host-leads";
import { useNotificationTarget } from "@/hooks/useNotificationTarget";
import { formatDateTime } from "@/lib/format-date";
import { APP_NAME } from "@/lib/brand";
import { friendlyError } from "@/lib/errors";
import { ListSkeleton } from "@/components/ListSkeleton";
import { LoadError } from "@/components/LoadError";

export const Route = createFileRoute("/_authenticated/admin/leads")({
  head: () => ({ meta: [{ title: `Host leads | ${APP_NAME}` }, { name: "description", content: "Admin list of people who asked to be called about hosting." }] }),
  component: Leads,
});

function Leads() {
  const { t, i18n } = useTranslation();
  const { countries } = useCountry();
  const lang = i18n.language.slice(0, 2);
  const [status, setStatus] = useState<HostLeadStatus | "">("");
  const [country, setCountry] = useState("");
  const qc = useQueryClient();
  const listFn = useServerFn(adminListHostLeads);
  const updateFn = useServerFn(adminUpdateHostLead);
  const exportFn = useServerFn(adminExportHostLeads);
  const filter = { status: status || undefined, country: country || undefined };
  const q = useInfiniteQuery({
    queryKey: ["admin-host-leads", status, country],
    queryFn: ({ pageParam }) => listFn({ data: { ...filter, offset: pageParam } }),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => (last.hasMore ? pages.reduce((n, p) => n + p.rows.length, 0) : undefined),
    retry: false,
  });
  const leads = q.data?.pages.flatMap(p => p.rows);
  useNotificationTarget(leads);
  const update = useMutation({
    mutationFn: (v: { id: string; status?: HostLeadStatus; admin_notes?: string }) => updateFn({ data: v }),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["admin-host-leads"] }); void qc.invalidateQueries({ queryKey: ["admin-host-lead-counts"] }); },
    onError: e => toast.error(friendlyError(e, t)),
  });
  const download = useMutation({
    mutationFn: () => exportFn({ data: filter }),
    onSuccess: ({ csv }) => {
      const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url; a.download = `host-leads-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
      URL.revokeObjectURL(url);
    },
    onError: e => toast.error(friendlyError(e, t)),
  });
  const nameOf = (code: string) => countries.find(c => c.code === code)?.names[lang] ?? countries.find(c => c.code === code)?.names.en ?? code;
  const sel = "min-h-11 rounded-xl border border-border bg-background px-3 py-2 text-sm";
  return <div className="flex min-h-screen flex-col bg-background">
    <AppHeader role="host" />
    <main className="admin-screen mx-auto w-full max-w-4xl flex-1 px-4 py-8">
      <h1 className="font-display text-3xl font-extrabold uppercase">{t("host_lead.admin_title")}</h1>
      <div className="mt-4 grid min-w-0 gap-2 sm:grid-cols-3">
        <select aria-label={t("host_lead.all_statuses")} value={status} onChange={e => setStatus(e.target.value as HostLeadStatus | "")} className={sel}>
          <option value="">{t("host_lead.all_statuses")}</option>
          {HOST_LEAD_STATUSES.map(s => <option key={s} value={s}>{t(`host_lead.status_${s}`)}</option>)}
        </select>
        <select aria-label={t("host_lead.all_countries")} value={country} onChange={e => setCountry(e.target.value)} className={sel}>
          <option value="">{t("host_lead.all_countries")}</option>
          {countries.map(c => <option key={c.code} value={c.code}>{nameOf(c.code)}</option>)}
        </select>
        <Button type="button" variant="outline" className="min-h-11" disabled={download.isPending} onClick={() => download.mutate()}><Download />{t("host_lead.csv")}</Button>
      </div>
      <div className="mt-6 space-y-4">
        {q.isLoading && <ListSkeleton />}
        {q.isError && <LoadError error={q.error} onRetry={() => void q.refetch()} />}
        {leads?.length === 0 && <p className="text-sm text-muted-foreground">{t("host_lead.empty")}</p>}
        {leads?.map(l => {
          const digits = l.phone.replace(/\D/g, "");
          return <article key={l.id} data-notification-id={l.id} className="rounded-2xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0"><h2 className="font-display text-lg font-extrabold">{l.name}</h2>
                <p className="text-xs text-muted-foreground">{nameOf(l.country)} · <bdi>{formatDateTime(l.created_at)}</bdi>{l.language ? ` · ${l.language.toUpperCase()}` : ""}{l.user_id ? ` · ${t("host_lead.signed_in")}` : ""}</p></div>
              <select aria-label={t("host_lead.status")} value={l.status} onChange={e => update.mutate({ id: l.id, status: e.target.value as HostLeadStatus })} className={sel}>
                {HOST_LEAD_STATUSES.map(s => <option key={s} value={s}>{t(`host_lead.status_${s}`)}</option>)}
              </select>
            </div>
            <p className="mt-2 text-sm" dir="ltr">{l.phone}{l.email ? ` · ${l.email}` : ""}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button asChild variant="outline" className="min-h-11"><a href={`https://wa.me/${digits}`} target="_blank" rel="noopener noreferrer"><MessageCircle />WhatsApp</a></Button>
              <Button asChild variant="outline" className="min-h-11"><a href={`tel:${l.phone.replace(/\s/g, "")}`}><Phone />{t("host_lead.call")}</a></Button>
              {l.latitude != null && l.longitude != null && <Button asChild variant="outline" className="min-h-11"><a href={`https://www.google.com/maps?q=${l.latitude},${l.longitude}`} target="_blank" rel="noopener noreferrer"><MapPin />{t("host_lead.map")}</a></Button>}
            </div>
            {l.place_note && <p className="mt-2 text-sm"><span className="font-semibold">{t("host_lead.place")}: </span>{l.place_note}</p>}
            <p className="mt-1 text-sm"><span className="font-semibold">{t("host_lead.has_charger")}: </span>{l.has_charger ? t("host_lead.yes") : t("host_lead.no")}{l.charger_details ? ` — ${l.charger_details}` : ""}</p>
            {l.message && <p className="mt-1 whitespace-pre-line text-sm">{l.message}</p>}
            {(l.utm_source || l.utm_campaign || l.ref_code) && <p className="mt-1 font-mono text-[11px] text-muted-foreground" dir="ltr">{[l.utm_source, l.utm_medium, l.utm_campaign, l.ref_code].filter(Boolean).join(" / ")}</p>}
            <NotesEditor key={l.updated_at} initial={l.admin_notes ?? ""} onSave={v => update.mutate({ id: l.id, admin_notes: v })} />
          </article>;
        })}
        {q.hasNextPage && <Button type="button" variant="outline" className="min-h-11 w-full" disabled={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>{t("host_lead.load_more")}</Button>}
      </div>
    </main>
  </div>;
}

function NotesEditor({ initial, onSave }: { initial: string; onSave: (v: string) => void }) {
  const { t } = useTranslation();
  const [v, setV] = useState(initial);
  return <div className="mt-3 flex flex-col gap-2 sm:flex-row">
    <textarea aria-label={t("host_lead.notes")} placeholder={t("host_lead.notes")} rows={2} maxLength={2000} value={v} onChange={e => setV(e.target.value)} className="min-w-0 flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm" />
    <Button type="button" variant="outline" className="min-h-11" disabled={v === initial} onClick={() => onSave(v)}>{t("host_lead.save_notes")}</Button>
  </div>;
}
