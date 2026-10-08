import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { Bell, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dismissPowerNotification, listPowerNotifications } from "@/lib/power.functions";

export function PowerNotifications() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const list = useServerFn(listPowerNotifications);
  const dismiss = useServerFn(dismissPowerNotification);
  const { data: notifications = [] } = useQuery({ queryKey: ["power-notifications"], queryFn: () => list(), refetchInterval: 60_000 });
  const mutation = useMutation({ mutationFn: (id: string) => dismiss({ data: { id } }), onSuccess: () => { void qc.invalidateQueries({ queryKey: ["power-notifications"] }); } });
  if (!notifications.length) return null;
  return <section aria-label={t("power.notifications")} aria-live="polite" className="border-b border-border bg-muted px-4 py-3">
    <div className="mx-auto max-w-7xl space-y-2">{notifications.map((notification) => <div key={notification.id} className="flex items-start gap-3 text-sm">
      <Bell className="mt-1 size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1"><p>{t("power.lost_notification", { name: notification.charger_name })}</p><p className="mt-1 text-xs text-muted-foreground">{new Date(notification.created_at).toLocaleString(i18n.language)}</p><Button asChild variant="link" className="h-auto p-0"><Link to="/app/reservations/$id" params={{ id: notification.reservation_id }}>{t("power.view_booking")}</Link></Button></div>
      <Button variant="ghost" size="icon" aria-label={t("common.close")} disabled={mutation.isPending} onClick={() => mutation.mutate(notification.id)}><X /></Button>
    </div>)}{mutation.isError && <p role="alert" className="text-xs text-destructive">{t("common.error_generic")}</p>}</div>
  </section>;
}