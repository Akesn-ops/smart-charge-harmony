import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { adminListSupport, adminReplySupport, SUPPORT_STATUSES } from "@/lib/support.functions";
import { formatMoney } from "@/lib/country";
import { formatDateTime } from "@/lib/format-date";
import { friendlyError } from "@/lib/errors";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";

type R = Awaited<ReturnType<typeof adminListSupport>>[number];
type Status = (typeof SUPPORT_STATUSES)[number];

export function SupportReview({ r }: { r: R }) {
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
    <div data-notification-id={r.id} className="space-y-1">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
        <span className="flex min-w-0 flex-wrap items-center gap-2 font-semibold">{t(`contact.cat_${r.category}`)}{r.via_assistant && <span className="rounded-full bg-primary/15 px-2 py-0.5 font-sans text-[10px] font-bold text-primary">{t("assistant.via_badge")}</span>}</span>
        
      </div>
      <div className="mt-1 text-xs text-muted-foreground" dir="auto">
        {r.sender.name ?? ""} <span dir="ltr">{r.sender.email ?? ""}</span> · <bdi>{formatDateTime(r.created_at)}</bdi>
      </div>
      {(r.charger || r.session) && (
        <div className="mt-3 hidden gap-1 border-t border-border py-3 text-xs lg:grid">
          {r.charger && <div>{t("contact.ctx_charger")}: <b>{r.charger.name}</b> ({r.charger.city}) · {t("contact.ctx_host")}: {r.charger.host}</div>}
          {r.session && (
            <div dir="auto">
              {t("contact.ctx_session")} <span dir="ltr">#{r.session.id.slice(0, 8)}</span> · {t(`pilot.status_${r.session.status}`)} · {t("contact.ctx_kwh")}: <span dir="ltr">{r.session.metered_kwh != null ? `${r.session.metered_kwh.toFixed(2)} kWh` : ""}</span> · {t("contact.ctx_amount")}: <span dir="ltr">{r.session.amount != null ? formatMoney(r.session.amount) : ""}</span>
            </div>
          )}
        </div>
      )}
      {r.solution_line && <p className="mt-3 text-sm font-semibold text-primary">{t(`solutions.${r.solution_line}_title`)}</p>}
      <p className="mt-3 whitespace-pre-line text-sm">{r.message}</p>
      {r.replies.map((x) => (
        <div key={x.id} className={`mt-3 rounded-xl p-3 text-sm ${x.is_admin ? "border border-primary/40 bg-primary/10" : "bg-surface"}`}>
          <div className="font-sans text-[10px] text-muted-foreground">{x.is_admin ? t("contact.team") : t("contact.sender")} · <bdi>{formatDateTime(x.created_at)}</bdi></div>
          <p className="mt-1 whitespace-pre-line">{x.body}</p>
        </div>
      ))}
      
      <textarea aria-label={t("contact.reply_placeholder")} value={body} maxLength={4000} rows={3} onChange={(e) => setBody(e.target.value)} placeholder={t("contact.reply_placeholder")} className="mt-3 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm" />
      <div className="admin-inbox-actions mt-3">
        <Button disabled={act.isPending || !body.trim()} onClick={() => act.mutate("answered")} variant="default" className="w-full">{t("contact.reply_answered")}</Button>
        <Accordion type="single" collapsible><AccordionItem value="status" className="border-0"><AccordionTrigger className="text-start text-muted-foreground">{t("admin_space.details")}</AccordionTrigger><AccordionContent className="grid grid-cols-2 gap-2">
        {SUPPORT_STATUSES.filter((s) => s !== r.status).map((s) => (
          <Button key={s} disabled={act.isPending} onClick={() => act.mutate(s)} variant="outline" className="lg:inline-flex">{t("contact.mark")} {t(`contact.status_${s}`)}</Button>
        ))}
        </AccordionContent></AccordionItem></Accordion>
      </div>
    </div>
  );
}
