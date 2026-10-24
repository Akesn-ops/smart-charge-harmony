import { useEffect, useState } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Bell, CheckCheck, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useCountry } from "@/components/CountryProvider";
import { supabase } from "@/integrations/supabase/client";
import { listNotifications, markNotificationsRead } from "@/lib/notifications.functions";
import { notificationLink, notificationMessage, notificationsText } from "@/lib/notification-copy";
import { formatDateTime } from "@/lib/format-date";
import type { AccountMode } from "@/lib/account-intent";

export function NotificationBell({ mode }: { mode: AccountMode }) {
  const { i18n } = useTranslation();
  const copy = notificationsText(i18n.language);
  const { userId } = useCountry();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const listFn = useServerFn(listNotifications);
  const readFn = useServerFn(markNotificationsRead);
  const queryKey = ["notifications", userId, mode];
  const query = useInfiniteQuery({
    queryKey, initialPageParam: 0, enabled: !!userId,
    queryFn: ({ pageParam }) => listFn({ data: { offset: pageParam, mode } }),
    getNextPageParam: (last, pages) => last.rows.length === 30 ? pages.length * 30 : undefined,
    refetchInterval: 60000,
  });
  const mark = useMutation({ mutationFn: (data: { id?: string; before?: string }) => readFn({ data: { ...data, mode } }), onSuccess: () => qc.invalidateQueries({ queryKey }) });
  useEffect(() => {
    if (!userId) return;
    const channel = supabase.channel(`notification-bell-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, () => { void qc.invalidateQueries({ queryKey: ["notifications", userId] }); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [userId, qc]);
  if (!userId) return null;
  const unread = query.data?.pages[0]?.unread ?? 0;
  const rows = query.data?.pages.flatMap(p => p.rows) ?? [];
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild><Button variant="outline" size="icon" aria-label={`${copy.title}${unread ? ` (${unread} ${copy.unread})` : ""}`} title={copy.title} className="relative min-h-11 min-w-11 bg-surface">
      <Bell className="size-5" />{unread > 0 && <span className="absolute -end-1 -top-1 min-w-5 rounded-full bg-destructive px-1 text-center text-[10px] font-bold leading-5 text-destructive-foreground">{unread > 99 ? "99+" : unread}</span>}
    </Button></PopoverTrigger>
    <PopoverContent align="end" className="w-[min(360px,calc(100vw-24px))] p-0" dir={i18n.language.startsWith("ar") ? "rtl" : "ltr"} aria-label={copy.title}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-3"><h2 className="font-semibold">{copy.title}</h2><Button variant="ghost" size="sm" disabled={!unread || mark.isPending} onClick={() => mark.mutate({ before: new Date().toISOString() })}><CheckCheck className="size-4" />{copy.allRead}</Button></div>
      <div className="max-h-[min(480px,60dvh)] overflow-y-auto">
        {query.isPending && <p className="p-5 text-sm text-muted-foreground" role="status">{copy.loading}</p>}
        {query.isError && <div className="p-4"><p role="alert" className="text-sm text-destructive">{copy.error}</p><Button variant="ghost" onClick={() => void query.refetch()}>{copy.retry}</Button></div>}
        {!query.isPending && !query.isError && !rows.length && <p className="p-6 text-sm text-muted-foreground">{copy.empty}</p>}
        {rows.map(row => {
          const isUnread = !row.read_at;
          return <Button key={row.id} variant="ghost" aria-current={isUnread ? "true" : undefined} className={`grid h-auto w-full grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-2.5 whitespace-normal rounded-none border-b border-border py-3.5 pe-3 ps-3 text-start ${isUnread ? "bg-primary/10" : ""}`} onClick={() => {
            const storedLink = row.kind === "support_reply" ? row.link.replace("/app/support", mode === "host" ? "/host/support" : "/app/support") : row.link;
            const link = notificationLink(storedLink);
            mark.mutate({ id: row.id });
            if (link) { setOpen(false); void navigate({ to: link }); }
          }}>
            <span className={`mt-[7px] size-2.5 shrink-0 rounded-full ${isUnread ? "bg-primary ring-2 ring-primary/30" : "bg-muted-foreground/35"}`} />
            <span className={`min-w-0 break-words text-sm leading-snug ${isUnread ? "font-medium" : "text-muted-foreground"}`}>{notificationMessage(i18n.language, row.text_key, row.parameters)}</span>
            <time dateTime={row.created_at} className="shrink-0 whitespace-nowrap pt-0.5 text-[11px] font-normal text-muted-foreground">{formatDateTime(row.created_at, i18n.language)}</time>
          </Button>;
        })}
        {query.hasNextPage && <Button variant="ghost" className="w-full" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}><ChevronDown className="size-4" />{copy.more}</Button>}
      </div>
      {mark.isError && <p role="alert" className="p-3 text-xs text-destructive">{copy.error}</p>}
    </PopoverContent>
  </Popover>;
}