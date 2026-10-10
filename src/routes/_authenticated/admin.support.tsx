import { createFileRoute, useRouterState } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { AppHeader } from "@/components/AppHeader";
import { adminListSupport, adminReplySupport, SUPPORT_CATEGORIES, SUPPORT_STATUSES } from "@/lib/support.functions";
import { formatMoney } from "@/lib/country";
import { useNotificationTarget } from "@/hooks/useNotificationTarget";
import { formatDateTime } from "@/lib/format-date";
import { APP_NAME } from "@/lib/brand";
import { friendlyError } from "@/lib/errors";
import { ListSkeleton } from "@/components/ListSkeleton";
import { LoadError } from "@/components/LoadError";

export const Route = createFileRoute("/_authenticated/admin/support")({
  head: () => ({
    meta: [
      { title: `Support inbox | ${APP_NAME}` },
      { name: "description", content: `Admin inbox: read and answer messages sent to the ${APP_NAME} team.` },
      { property: "og:title", content: `Support inbox | ${APP_NAME}` },
      { property: "og:description", content: "Answer support requests from drivers and hosts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Inbox,
});

type Status = (typeof SUPPORT_STATUSES)[number];
type Cat = (typeof SUPPORT_CATEGORIES)[number];

function Inbox() {
  const { t } = useTranslation();
  const search = useRouterState({ select: s => s.location.searchStr });
  const [status, setStatus] = useState<Status | "">(new URLSearchParams(search).has("notification") ? "" : "open");
  const [category, setCategory] = useState<Cat | "">("");
  const fn = useServerFn(adminListSupport);
  const q = useQuery({
    queryKey: ["admin-support", status, category],
    queryFn: () => fn({ data: { status: status || undefined, category: category || undefined } }),
    retry: false,
  });
  useNotificationTarget(q.data);
  const sel = "min-h-11 rounded-xl border border-border bg-background px-3 py-2 text-sm";
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader role="host" />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
        <h1 className="font-display text-3xl font-extrabold uppercase">{t("contact.inbox")}</h1>
        <div className="mt-4 flex flex-wrap gap-2">
          <select aria-label={t("contact.all_statuses")} value={status} onChange={(e) => setStatus(e.target.value as Status | "")} className={sel}>
            <option value="">{t("contact.all_statuses")}</option>
            {SUPPORT_STATUSES.map((s) => <option key={s} value={s}>{t(`contact.status_${s}`)}</option>)}
          </select>
          <select aria-label={t("contact.all_categories")} value={category} onChange={(e) => setCategory(e.target.value as Cat | "")} className={sel}>
            <option value="">{t("contact.all_categories")}</option>
            {SUPPORT_CATEGORIES.map((c) => <option key={c} value={c}>{t(`contact.cat_${c}`)}</option>)}
          </select>
        </div>
        {q.isPending && <div className="mt-6"><ListSkeleton rows={3} /></div>}
        {q.isError && (/not authori[sz]ed/i.test(q.error.message) ? <p role="alert" className="mt-6 rounded-2xl border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">{t("admin.not_admin")}</p> : <LoadError className="mt-6" error={q.error} onRetry={() => void q.refetch()} />)}
        {q.data?.length === 0 && <p className="mt-6 rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">{t("contact.inbox_empty")}</p>}
        <div className="mt-6 space-y-4">{q.data?.map((r) => <Item key={r.id} r={r} />)}</div>
      </main>
    </div>
  );
}

type R = Awaited<ReturnType<typeof adminListSupport>>[number];

function Item({ r }: { r: R }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [body, setBody] = useState("");
  const fn = useServerFn(adminReplySupport);
  const act = useMutation({
    mutationFn: (status: Status) => fn({ data: { id: r.id, body: body.trim() || undefined, status } }),
    onSuccess: () => { setBody(""); void qc.invalidateQueries({ queryKey: ["admin-support"] }); void qc.invalidateQueries({ queryKey: ["admin-support-count"] }); },
    onError: (e) => toast.error(friendlyError(e, t)),
  });
  return (
    <div data-notification-id={r.id} className="rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 font-display font-extrabold">{t(`contact.cat_${r.category}`)}{r.via_assistant && <span className="rounded-full bg-primary/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-primary">{t("assistant.via_badge")}</span>}</span>
        <span className="font-mono text-[10px] uppercase">{t(`contact.status_${r.status}`)}</span>
      </div>
      <div className="mt-1 text-xs text-muted-foreground" dir="auto">
        {r.sender.name ?? ""} <span dir="ltr">{r.sender.email ?? ""}</span> · {r.sender.signedIn ? t("contact.signed_in_user") : t("contact.logged_out_user")} · <bdi>{formatDateTime(r.created_at)}</bdi>
      </div>
      {(r.charger || r.session) && (
        <div className="mt-3 grid gap-1 rounded-xl border border-border bg-surface p-3 text-xs">
          {r.charger && <div>{t("contact.ctx_charger")}: <b>{r.charger.name}</b> ({r.charger.city}) · {t("contact.ctx_host")}: {r.charger.host ?? "—"}</div>}
          {r.session && (
            <div dir="auto">
              {t("contact.ctx_session")} <span dir="ltr">#{r.session.id.slice(0, 8)}</span> · {t(`pilot.status_${r.session.status}`)} · {t("contact.ctx_kwh")}: <span dir="ltr">{r.session.metered_kwh != null ? `${r.session.metered_kwh.toFixed(2)} kWh` : "—"}</span> · {t("contact.ctx_amount")}: <span dir="ltr">{r.session.amount != null ? formatMoney(r.session.amount) : "—"}</span>
            </div>
          )}
        </div>
      )}
      {r.solution_line && <p className="mt-3 text-sm font-semibold text-primary">{t(`solutions.${r.solution_line}_title`)}</p>}
      <p className="mt-3 whitespace-pre-line text-sm">{r.message}</p>
      {r.replies.map((x) => (
        <div key={x.id} className={`mt-3 rounded-xl p-3 text-sm ${x.is_admin ? "border border-primary/40 bg-primary/10" : "bg-surface"}`}>
          <div className="font-mono text-[10px] uppercase text-muted-foreground">{x.is_admin ? t("contact.team") : t("contact.sender")} · <bdi>{formatDateTime(x.created_at)}</bdi></div>
          <p className="mt-1 whitespace-pre-line">{x.body}</p>
        </div>
      ))}
      {!r.sender.signedIn && <p className="mt-3 text-[11px] text-muted-foreground">{t("contact.anon_note")}</p>}
      <textarea aria-label={t("contact.reply_placeholder")} value={body} maxLength={4000} rows={3} onChange={(e) => setBody(e.target.value)} placeholder={t("contact.reply_placeholder")} className="mt-3 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm" />
      <div className="mt-2 flex flex-wrap gap-2">
        <button disabled={act.isPending || !body.trim()} onClick={() => act.mutate("answered")} className="min-h-11 rounded-xl bg-primary px-3 py-2 font-mono text-[10px] font-bold uppercase text-primary-foreground disabled:opacity-50">{t("contact.reply_answered")}</button>
        {SUPPORT_STATUSES.filter((s) => s !== r.status).map((s) => (
          <button key={s} disabled={act.isPending} onClick={() => act.mutate(s)} className="min-h-11 rounded-xl border border-border px-3 py-2 font-mono text-[10px] font-bold uppercase disabled:opacity-50">{t("contact.mark")} {t(`contact.status_${s}`)}</button>
        ))}
      </div>
    </div>
  );
}
