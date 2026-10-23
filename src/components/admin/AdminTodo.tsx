import { useState } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { Phone, PlugZap, MessageCircle, Users } from "lucide-react";
import { toast } from "sonner";
import { listPendingChargers, listRereviewChargers } from "@/lib/chargers.functions";
import { adminListSupport, SUPPORT_CATEGORIES } from "@/lib/support.functions";
import { adminListHostLeads, adminUpdateHostLead, adminExportHostLeads } from "@/lib/host-leads.functions";
import { HOST_LEAD_STATUSES, type HostLeadStatus } from "@/lib/host-leads";
import { newestFirst } from "@/lib/admin-navigation";
import { formatDateTime } from "@/lib/format-date";
import { friendlyError } from "@/lib/errors";
import { Button } from "@/components/ui/button";
import { ListSkeleton } from "@/components/ListSkeleton";
import { LoadError } from "@/components/LoadError";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import { ChargerReview, RereviewRow } from "./ChargerReview";
import { SupportReview } from "./SupportReview";
import { useCountry } from "@/components/CountryProvider";
import { useNotificationTarget } from "@/hooks/useNotificationTarget";

type Charger = Awaited<ReturnType<typeof listPendingChargers>>[number];
type Changed = Awaited<ReturnType<typeof listRereviewChargers>>[number];
type Support = Awaited<ReturnType<typeof adminListSupport>>[number];
type Lead = Awaited<ReturnType<typeof adminListHostLeads>>["rows"][number];
type Task = { id: string; date: string } & ({ kind: "charger"; row: Charger } | { kind: "changed"; row: Changed } | { kind: "support"; row: Support } | { kind: "lead"; row: Lead });

export function AdminTodo() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const pendingFn = useServerFn(listPendingChargers);
  const changedFn = useServerFn(listRereviewChargers);
  const supportFn = useServerFn(adminListSupport);
  const leadFn = useServerFn(adminListHostLeads);
  const chargers = useQuery({ queryKey: ["admin-pending-chargers"], queryFn: () => pendingFn(), retry: false });
  const changed = useQuery({ queryKey: ["admin-rereview-chargers"], queryFn: () => changedFn(), retry: false });
  const support = useQuery({ queryKey: ["admin-support", "open", ""], queryFn: () => supportFn({ data: { status: "open" } }), retry: false });
  const leads = useInfiniteQuery({ queryKey: ["admin-host-leads", "new", ""], initialPageParam: 0, queryFn: ({ pageParam }) => leadFn({ data: { status: "new", offset: pageParam } }), getNextPageParam: (last, pages) => last.hasMore ? pages.reduce((n, p) => n + p.rows.length, 0) : undefined, retry: false });
  const tasks: Task[] = newestFirst([
    ...(chargers.data ?? []).map(row => ({ id: row.id, date: row.created_at, kind: "charger" as const, row })),
    ...(changed.data ?? []).map(row => ({ id: row.id, date: row.needs_rereview_at, kind: "changed" as const, row })),
    ...(support.data ?? []).map(row => ({ id: row.id, date: row.created_at, kind: "support" as const, row })),
    ...(leads.data?.pages.flatMap(p => p.rows) ?? []).map(row => ({ id: row.id, date: row.created_at, kind: "lead" as const, row })),
  ]);
  useNotificationTarget(tasks);
  const queries = [chargers, changed, support, leads];
  const ready = queries.every(q => q.isSuccess);
  const done = () => {
    for (const key of ["admin-pending-chargers", "admin-rereview-chargers", "admin-pending-count", "admin-overview", "admin-health"]) void qc.invalidateQueries({ queryKey: [key] });
  };
  return <main className="admin-screen mx-auto w-full max-w-4xl flex-1 px-4 py-6 lg:py-10">
    <h1 className="font-display text-3xl font-bold">{t("admin_space.todo")}</h1>
    {queries.some(q => q.isPending) && <div className="mt-6"><ListSkeleton rows={3} /></div>}
    {queries.map((q, i) => q.isError ? <LoadError key={i} className="mt-4" error={q.error} onRetry={() => void q.refetch()} /> : null)}
    {ready && tasks.length === 0 && <p className="py-16 text-center text-muted-foreground">{t("admin_space.empty")}</p>}
    <div className="mt-6 space-y-3">{tasks.map(task => {
      const Icon = task.kind === "support" ? MessageCircle : task.kind === "lead" ? Users : PlugZap;
      const label = task.kind === "support" ? t(`contact.cat_${task.row.category}`) : task.kind === "changed" ? t("admin.rereview_title") : task.row.name;
      return <article key={`${task.kind}-${task.id}`} data-notification-id={task.id} className="rounded-lg border border-border bg-card p-4">
        <div className="mb-2 flex items-start justify-between gap-3"><div className="flex min-w-0 items-start gap-2"><Icon className="mt-0.5 size-4 shrink-0 text-primary" /><h2 className="min-w-0 text-base font-semibold" dir="auto">{label}</h2></div><time className="shrink-0 text-xs text-muted-foreground" dateTime={task.date}><bdi>{formatDateTime(task.date)}</bdi></time></div>
        {task.kind === "lead" ? <LeadReview lead={task.row} /> : <Accordion type="single" collapsible>
          <AccordionItem value="action" className="border-0"><AccordionTrigger className="min-h-12 justify-start gap-2 py-2 text-start text-primary">{task.kind === "support" ? t("admin_space.reply") : t("admin_space.review")}</AccordionTrigger><AccordionContent className="pt-3">
            {task.kind === "charger" ? <ChargerReview c={task.row} onDone={done} /> : task.kind === "changed" ? <RereviewRow c={task.row} onDone={done} /> : <SupportReview r={task.row} />}
          </AccordionContent></AccordionItem>
        </Accordion>}
      </article>;
    })}</div>
    {leads.hasNextPage && <Button variant="outline" className="mt-4 w-full" disabled={leads.isFetchingNextPage} onClick={() => void leads.fetchNextPage()}>{t("host_lead.load_more")}</Button>}
    <Accordion type="single" collapsible className="mt-8"><AccordionItem value="history"><AccordionTrigger className="text-start">{t("admin_space.history")}</AccordionTrigger><AccordionContent><AdminHistory /></AccordionContent></AccordionItem></Accordion>
  </main>;
}

function LeadReview({ lead, history = false }: { lead: Lead; history?: boolean }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const fn = useServerFn(adminUpdateHostLead);
  const [notes, setNotes] = useState(lead.admin_notes ?? "");
  const update = useMutation({ mutationFn: (data: { id: string; status?: HostLeadStatus; admin_notes?: string }) => fn({ data }), onSuccess: () => { for (const key of ["admin-host-leads", "admin-host-lead-counts"]) void qc.invalidateQueries({ queryKey: [key] }); }, onError: e => toast.error(friendlyError(e, t)) });
  return <>
    <div className="flex flex-wrap items-center justify-between gap-2"><a href={`tel:${lead.phone.replace(/\s/g, "")}`} className="flex min-h-11 items-center gap-2 text-sm text-primary"><Phone className="size-4" /><bdi>{lead.phone}</bdi></a><Button disabled={update.isPending} onClick={() => update.mutate({ id: lead.id, status: "contacted" })}>{t("admin_space.called")}</Button></div>
    <Accordion type="single" collapsible><AccordionItem value="details" className="border-0"><AccordionTrigger className="py-2 text-start text-muted-foreground">{t("admin_space.details")}</AccordionTrigger><AccordionContent className="space-y-3">
      {lead.email && <p dir="ltr">{lead.email}</p>}
      {lead.place_note && <p>{lead.place_note}</p>}
      <p>{t("host_lead.has_charger")}: {lead.has_charger ? t("host_lead.yes") : t("host_lead.no")}{lead.charger_details && ` · ${lead.charger_details}`}</p>
      {lead.message && <p className="whitespace-pre-line">{lead.message}</p>}
      <div className="flex flex-wrap gap-2"><Button asChild variant="outline"><a href={`https://wa.me/${lead.phone.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer">WhatsApp</a></Button>{lead.latitude != null && lead.longitude != null && <Button asChild variant="outline"><a href={`https://www.google.com/maps?q=${lead.latitude},${lead.longitude}`} target="_blank" rel="noopener noreferrer">{t("host_lead.map")}</a></Button>}</div>
      <select aria-label={t("host_lead.status")} value={lead.status} onChange={e => update.mutate({ id: lead.id, status: e.target.value as HostLeadStatus })} className="w-full border border-input bg-background px-3">{HOST_LEAD_STATUSES.map(s => <option key={s} value={s}>{t(`host_lead.status_${s}`)}</option>)}</select>
      {[lead.utm_source, lead.utm_medium, lead.utm_campaign, lead.ref_code].some(Boolean) && <p className="hidden text-xs text-muted-foreground lg:block" dir="ltr">{[lead.utm_source, lead.utm_medium, lead.utm_campaign, lead.ref_code].filter(Boolean).join(" / ")}</p>}
      <textarea aria-label={t("host_lead.notes")} placeholder={t("host_lead.notes")} rows={2} maxLength={2000} value={notes} onChange={e => setNotes(e.target.value)} className="w-full border border-input bg-background" /><Button variant="outline" disabled={update.isPending || notes === (lead.admin_notes ?? "")} onClick={() => update.mutate({ id: lead.id, admin_notes: notes })}>{t("host_lead.save_notes")}</Button>
      {history && <p className="text-xs text-muted-foreground"><bdi>{formatDateTime(lead.created_at)}</bdi></p>}
    </AccordionContent></AccordionItem></Accordion>
  </>;
}

function AdminHistory() {
  const { t } = useTranslation();
  const [kind, setKind] = useState("support");
  const [status, setStatus] = useState("");
  const [country, setCountry] = useState("");
  const [category, setCategory] = useState("");
  const { countries } = useCountry();
  const supportFn = useServerFn(adminListSupport);
  const leadFn = useServerFn(adminListHostLeads);
  const exportFn = useServerFn(adminExportHostLeads);
  const support = useQuery({ queryKey: ["admin-support", "history", status, category], queryFn: () => supportFn({ data: { status: status === "open" || status === "answered" || status === "closed" ? status : undefined, category: SUPPORT_CATEGORIES.includes(category as typeof SUPPORT_CATEGORIES[number]) ? category as typeof SUPPORT_CATEGORIES[number] : undefined } }), enabled: kind === "support", retry: false });
  const leads = useInfiniteQuery({ queryKey: ["admin-host-leads", "history", status, country], queryFn: ({ pageParam }) => leadFn({ data: { country: country || undefined, offset: pageParam, status: HOST_LEAD_STATUSES.includes(status as HostLeadStatus) ? status as HostLeadStatus : undefined } }), initialPageParam: 0, getNextPageParam: (last, pages) => last.hasMore ? pages.reduce((n, p) => n + p.rows.length, 0) : undefined, enabled: kind === "leads", retry: false });
  const download = useMutation({ mutationFn: () => exportFn({ data: { country: country || undefined, status: HOST_LEAD_STATUSES.includes(status as HostLeadStatus) ? status as HostLeadStatus : undefined } }), onSuccess: ({ csv }) => { const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" })); const a = document.createElement("a"); a.href = url; a.download = "host-leads.csv"; a.click(); URL.revokeObjectURL(url); } });
  return <div className="space-y-4"><div className="grid gap-2 lg:grid-cols-4"><select aria-label={t("admin_space.history")} value={kind} onChange={e => { setKind(e.target.value); setStatus(""); }} className="border border-input bg-background px-3"><option value="support">{t("contact.inbox")}</option><option value="leads">{t("host_lead.admin_title")}</option></select><select aria-label={t("contact.all_statuses")} value={status} onChange={e => setStatus(e.target.value)} className="border border-input bg-background px-3"><option value="">{t("contact.all_statuses")}</option>{(kind === "leads" ? HOST_LEAD_STATUSES : ["open", "answered", "closed"]).map(s => <option key={s} value={s}>{t(`${kind === "leads" ? "host_lead" : "contact"}.status_${s}`)}</option>)}</select>{kind === "leads" ? <select aria-label={t("host_lead.all_countries")} value={country} onChange={e => setCountry(e.target.value)} className="border border-input bg-background px-3"><option value="">{t("host_lead.all_countries")}</option>{countries.map(c => <option key={c.code} value={c.code}>{c.names.en}</option>)}</select> : <select aria-label={t("contact.all_categories")} value={category} onChange={e => setCategory(e.target.value)} className="border border-input bg-background px-3"><option value="">{t("contact.all_categories")}</option>{SUPPORT_CATEGORIES.map(c => <option key={c} value={c}>{t(`contact.cat_${c}`)}</option>)}</select>}{kind === "leads" && <Button variant="outline" disabled={download.isPending} onClick={() => download.mutate()}>{t("host_lead.csv")}</Button>}</div>
    {(kind === "support" ? support : leads).isPending && <ListSkeleton />}
    {support.isError && kind === "support" && <LoadError error={support.error} onRetry={() => void support.refetch()} />}
    {leads.isError && kind === "leads" && <LoadError error={leads.error} onRetry={() => void leads.refetch()} />}
    <Accordion type="single" collapsible>{kind === "support" ? support.data?.map(r => <AccordionItem key={r.id} value={r.id} data-notification-id={r.id}><AccordionTrigger className="text-start">{t(`contact.cat_${r.category}`)} · <bdi>{formatDateTime(r.created_at)}</bdi></AccordionTrigger><AccordionContent><SupportReview r={r} /></AccordionContent></AccordionItem>) : leads.data?.pages.flatMap(p => p.rows).map(l => <AccordionItem key={l.id} value={l.id} data-notification-id={l.id}><AccordionTrigger className="text-start">{l.name}</AccordionTrigger><AccordionContent><LeadReview lead={l} history /></AccordionContent></AccordionItem>)}</Accordion>
    {kind === "leads" && leads.hasNextPage && <Button variant="outline" disabled={leads.isFetchingNextPage} onClick={() => void leads.fetchNextPage()}>{t("host_lead.load_more")}</Button>}
  </div>;
}