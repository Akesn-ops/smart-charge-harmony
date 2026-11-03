import { createFileRoute, Link, useRouterState } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { claimMySupportRequests, listMySupportRequests, replyMySupportRequest } from "@/lib/support.functions";
import { useNotificationTarget } from "@/hooks/useNotificationTarget";
import { formatDateTime } from "@/lib/format-date";
import { APP_NAME } from "@/lib/brand";
import { friendlyError } from "@/lib/errors";
import { ListSkeleton } from "@/components/ListSkeleton";
import { LoadError } from "@/components/LoadError";
import { EmptyState } from "@/components/EmptyState";
import { Inbox } from "lucide-react";

export const Route = createFileRoute("/_authenticated/app/support")({
  head: () => ({
    meta: [
      { title: `My support requests | ${APP_NAME}` },
      { name: "description", content: `See the messages you sent to the ${APP_NAME} team, their status and the replies.` },
      { property: "og:title", content: `My support requests | ${APP_NAME}` },
      { property: "og:description", content: `Your messages to ${APP_NAME} and the team's replies.` },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MyRequests,
});

export function MyRequests() {
  const { t } = useTranslation();
  const hostMode = useRouterState({ select: s => s.location.pathname.startsWith("/host") });
  const fn = useServerFn(listMySupportRequests);
  const claim = useServerFn(claimMySupportRequests);
  const q = useQuery({
    queryKey: ["my-support"],
    queryFn: async () => {
      // Signed-out requests sent with this confirmed email join the account first; failures are ignored.
      await claim().catch(() => null);
      return fn();
    },
  });
  useNotificationTarget(q.data);
  return (
    <main className="friendly-form mx-auto w-full max-w-2xl px-4 py-6">
      <Link to={hostMode ? "/host" : "/app"} className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary">← {hostMode ? t("common.back") : t("charger_detail.back")}</Link>
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-extrabold uppercase">{t("contact.my_requests")}</h1>
        <Link to="/support" search={hostMode ? { mode: "host" } : {}} className="inline-flex min-h-11 items-center rounded-2xl bg-primary px-4 py-2 font-mono text-[10px] font-bold uppercase text-primary-foreground">{t("contact.new_request")}</Link>
      </div>
      {q.isPending && <div className="mt-6"><ListSkeleton rows={2} /></div>}
      {q.isError && <LoadError className="mt-6" error={q.error} onRetry={() => void q.refetch()} />}
      {q.data?.length === 0 && (
        <EmptyState
          className="mt-6"
          icon={<Inbox className="size-6" strokeWidth={2.2} />}
          title={t("contact.none_yet")}
          actionLabel={t("contact.new_request")}
          actionTo="/support"
        />
      )}
      <div className="mt-6 space-y-4">
        {q.data?.map((r) => <RequestCard key={r.id} r={r} onDone={() => void q.refetch()} />)}
      </div>
    </main>
  );
}

type R = Awaited<ReturnType<typeof listMySupportRequests>>[number];

function RequestCard({ r, onDone }: { r: R; onDone: () => void }) {
  const { t } = useTranslation();
  const [body, setBody] = useState("");
  const fn = useServerFn(replyMySupportRequest);
  const reply = useMutation({ mutationFn: () => fn({ data: { id: r.id, body } }), onSuccess: () => { setBody(""); onDone(); } });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const chargerName = (r as any).chargers?.name as string | undefined;
  return (
    <div data-notification-id={r.id} className="rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-display font-extrabold">{t(`contact.cat_${r.category}`)}</span>
        <StatusPill status={r.status} />
      </div>
      <div className="mt-1 font-mono text-[10px] text-muted-foreground" dir="auto">{formatDateTime(r.created_at)}{chargerName ? ` · ${chargerName}` : ""}{r.session_id ? ` · #${r.session_id.slice(0, 8)}` : ""}</div>
      {r.solution_line && <p className="mt-3 text-sm font-semibold text-primary">{t(`solutions.${r.solution_line}_title`)}</p>}
      <p className="mt-3 whitespace-pre-line text-sm">{r.message}</p>
      {r.support_replies.map((x) => (
        <div key={x.id} className={`mt-3 rounded-xl p-3 text-sm ${x.is_admin ? "border border-primary/40 bg-primary/10" : "bg-surface"}`}>
          <div className="font-mono text-[10px] uppercase text-muted-foreground">{x.is_admin ? t("contact.team") : t("contact.you")} · <bdi>{formatDateTime(x.created_at)}</bdi></div>
          <p className="mt-1 whitespace-pre-line">{x.body}</p>
        </div>
      ))}
      {r.status !== "closed" && (
        <form className="mt-3 flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); if (body.trim()) reply.mutate(); }}>
          <input aria-label={t("contact.reply_placeholder")} value={body} maxLength={4000} onChange={(e) => setBody(e.target.value)} placeholder={t("contact.reply_placeholder")} className="min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm" />
          <button disabled={reply.isPending || !body.trim()} className="min-h-11 shrink-0 rounded-xl bg-primary px-3 py-2 font-mono text-[10px] font-bold uppercase text-primary-foreground disabled:opacity-50">{t("contact.reply")}</button>
        </form>
      )}
      {reply.error && <p role="alert" className="form-error mt-2">{(reply.error as Error).message.startsWith("rate_limited") ? t("contact.rate_limited_day") : friendlyError(reply.error, t)}</p>}
    </div>
  );
}

export function StatusPill({ status }: { status: string }) {
  const { t } = useTranslation();
  const cls = status === "open" ? "bg-warning/15 text-warning" : status === "answered" ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground";
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${cls}`}>{t(`contact.status_${status}`)}</span>;
}
