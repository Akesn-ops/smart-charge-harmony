import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Zap, MapPin, Star, Calendar as CalIcon, Heart, Navigation, Share2, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { getPublicCharger, toggleFavorite, listFavorites } from "@/lib/chargers.functions";
import { createReservation } from "@/lib/reservations.functions";
import { getChargerDetails } from "@/lib/charger-details.functions";
import { ChargerGallery } from "@/components/ChargerGallery";
import { PowerStatusLine } from "@/components/PowerStatus";
import { OpenStatusLine, WeeklyHours } from "@/components/OpeningHours";
import { usePowerStatuses } from "@/hooks/usePowerStatuses";
import { useLastWorked } from "@/hooks/useLastWorked";
import { LastWorkedLine } from "@/components/ChargeReport";
import { getProfile } from "@/lib/profiles.functions";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { VerifiedBadge, WhatsAppHelp } from "@/components/Support";
import { AcceptedPaymentMethods } from "@/components/PaymentMethods";
import { formatUsd, formatMoney, roundMoney } from "@/lib/country";
import { DemoTag } from "@/components/DemoTag";
import { formatDate } from "@/lib/format-date";
import { APP_NAME } from "@/lib/brand";
import { friendlyError } from "@/lib/errors";
import { DetailSkeleton } from "@/components/ListSkeleton";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { LoadError } from "@/components/LoadError";

export const Route = createFileRoute("/_authenticated/app/chargers/$id")({
  head: () => ({
    meta: [
      { title: `Charger details | ${APP_NAME}` },
      { name: "description", content: "Price per kWh, power, connector, ratings and slot booking for this charging point in your country." },
      { property: "og:title", content: `Charger details | ${APP_NAME}` },
      { property: "og:description", content: "Price per kWh, power, connector, ratings and slot booking for this charging point in your country." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ChargerDetail,
});

function ChargerDetail() {
  const { t } = useTranslation();
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [kwh, setKwh] = useState(20);
  const [date, setDate] = useState<Date>(new Date());
  const [startTime, setStartTime] = useState<string>("09:00");
  const [endTime, setEndTime] = useState<string>("10:00");
  const [isFavorite, setIsFavorite] = useState(false);

  const getCharger = useServerFn(getPublicCharger);
  const { data: c, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["charger", id],
    queryFn: () => getCharger({ data: { id } }),
  });

  const [bookingOpen, setBookingOpen] = useState(false);
  const { reports, now } = usePowerStatuses();
  const lastWorked = useLastWorked();
  const noPower = reports.get(id)?.status === "no_power";
  const detailsFn = useServerFn(getChargerDetails);
  const details = useQuery({ queryKey: ["charger-details", id], queryFn: () => detailsFn({ data: { id } }) });

  const getProfileFn = useServerFn(getProfile);
  const { data: profile } = useQuery({ queryKey: ["profile"], queryFn: () => getProfileFn() });

  const listFavFn = useServerFn(listFavorites);
  const { data: favorites = [], refetch: refetchFav } = useQuery({
    queryKey: ["favorites"],
    queryFn: () => listFavFn(),
  });

  useEffect(() => {
    if (favorites) setIsFavorite(favorites.includes(id));
  }, [favorites, id]);

  useEffect(() => {
    if (profile?.vehicle_battery_kwh) {
      const defaultKwh = Math.max(5, Math.round(Number(profile.vehicle_battery_kwh) * 0.6));
      setKwh(defaultKwh);
    }
  }, [profile]);

  const toggleFn = useServerFn(toggleFavorite);
  const toggle = useMutation({
    mutationFn: () => toggleFn({ data: { charger_id: id } }),
    onSuccess: () => {
      setIsFavorite((v) => !v);
      void refetchFav();
    },
  });

  const bookFn = useServerFn(createReservation);
  const book = useMutation({
    mutationFn: () => {
      const start = combineDateTime(date, startTime);
      const end = combineDateTime(date, endTime);
      if (end <= start) throw new Error(t("reservation.end_after_start"));
      return bookFn({
        data: {
          charger_id: id,
          start_at: start.toISOString(),
          end_at: end.toISOString(),
          estimated_kwh: kwh,
        },
      });
    },
    onSuccess: (r) => { if (r?.id) void navigate({ to: "/app/reservations/$id", params: { id: r.id } }); },
  });

  const estCost = useMemo(() => roundMoney(Number(c?.price_per_kwh ?? 0) * kwh), [c, kwh]);

  const share = async () => {
    // Shares the public preview page, which only exposes name, area, power and price.
    const url = `${window.location.origin}/chargers/${id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: c?.name, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success(t("share.link_copied"));
    } catch (error) {
      if ((error as Error)?.name !== "AbortError") toast.error(t("share.share_failed"));
    }
  };

  if (isLoading) return <DetailSkeleton label={t("common.loading")} />;
  if (isError) return <main className="mx-auto w-full max-w-3xl px-4 py-6"><LoadError error={error} onRetry={() => void refetch()} /></main>;
  if (!c) return <main className="mx-auto w-full max-w-3xl px-4 py-6"><LoadError error={new Error("Charger not found")} onRetry={() => void refetch()} /></main>;

  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${c.latitude},${c.longitude}`;
  const canBook = c.is_available && !noPower;
  const review = details.data?.review;

  return (
    <main className={`charger-page mx-auto w-full max-w-3xl ${c.is_demo ? "pb-8" : "pb-40"}`}>
      <ChargerGallery photos={(details.data?.photos.map((p) => p.url).filter((url): url is string => Boolean(url)) ?? (c.photo_url ? [c.photo_url] : []))} name={c.name} available={c.is_available} />
      <div className="px-4 py-5 sm:px-6">
        <header>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
            <div className="min-w-0">
              <h1 className="break-words font-display text-2xl font-bold leading-snug sm:text-3xl">{c.name}</h1>
              <p className="mt-1 break-words text-sm text-muted-foreground">{c.city}, {c.country}</p>
            </div>
            <Button variant="outline" size="icon" className="size-11 shrink-0" onClick={() => toggle.mutate()} disabled={toggle.isPending} aria-label={isFavorite ? t("charger_detail.remove_favorite") : t("charger_detail.add_favorite")} title={isFavorite ? t("charger_detail.remove_favorite") : t("charger_detail.add_favorite")}><Heart className={`size-5 ${isFavorite ? "text-destructive" : ""}`} fill={isFavorite ? "currentColor" : "none"} /></Button>
          </div>
          {c.is_demo && <p className="mt-3 flex flex-wrap items-center gap-2 rounded-md border border-border bg-muted px-3 py-2 text-sm text-muted-foreground"><DemoTag className="text-xs" />{t("demo_charger.note")}</p>}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Cell label={t("driver.price")} value={`${formatUsd(c.price_per_kwh, c.currency)}/kWh`} />
            <Cell label={t("driver.power")} value={`${c.power_kw} kW · ${c.connector.toUpperCase()}`} />
          </div>
          <div className="mt-3 space-y-1.5 text-sm">
            <OpenStatusLine opening={c.opening} now={now} className="text-sm" />
            <PowerStatusLine report={reports.get(id)} now={now} timeZone={c.opening.time_zone} />
            <LastWorkedLine at={lastWorked.get(id)} now={now} className="text-sm" />
            <p className={c.is_available ? "font-medium text-primary" : "font-medium text-muted-foreground"}>{c.is_available ? t("driver.available") : t("charger_detail.unavailable")}</p>
            {noPower && <p className="text-muted-foreground">{t("power.booking_blocked")}</p>}
          </div>
          <div className="mt-3"><VerifiedBadge status={c.approval_status} /></div>
          {c.is_demo && <Button asChild variant="outline" className="mt-5 min-h-12 w-full"><a href={directionsUrl} target="_blank" rel="noopener noreferrer"><Navigation className="size-4" />{t("charger_detail.open_in_maps")}</a></Button>}
        </header>

        {details.isError && <p role="alert" className="mt-4 text-sm text-destructive">{t("common.error_generic")}</p>}

        <div className="charger-sections mt-6 divide-y divide-border border-y border-border">
          <Section title={t("hours.title")}><WeeklyHours opening={c.opening} bare /></Section>
          {details.data?.accessNote && <Section title={t("charger_page.access_note")}><p className="whitespace-pre-wrap break-words text-sm">{details.data.accessNote}</p></Section>}
          <Section title={t("pay_methods.accepts_title")}><AcceptedPaymentMethods chargerId={id} compact hideTitle /></Section>
          <Section title={t("charger_page.latest_review")} aside={<span className="inline-flex items-center gap-1 text-sm text-muted-foreground"><Star className="size-4 text-primary" /><bdi dir="ltr">{Number(c.rating ?? 0).toFixed(1)}</bdi></span>}>
            {review ? <div className="space-y-2 text-sm">
              <p className="flex items-center gap-1"><Star className="size-4 text-primary" />{review.rating}/5 · {formatDate(review.created_at)}</p>
              {review.comment && <p className="whitespace-pre-wrap break-words text-muted-foreground">{review.comment}</p>}
            </div> : <p className="text-sm text-muted-foreground">{t("charger_page.no_reviews")}</p>}
          </Section>
          <Section title={t("charger_page.your_host")}>
            <p className="font-display text-lg font-semibold">{details.data?.hostFirstName || t("charger_page.host_unavailable")}</p>
            {c.description && <p className="mt-2 text-sm text-muted-foreground">{c.description}</p>}
            <p className="mt-2 flex items-start gap-2 text-sm text-muted-foreground"><MapPin className="mt-0.5 size-4 shrink-0" />{c.address}</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <WhatsAppHelp compact context={`${APP_NAME}: ${c.name}`} />
              <Button asChild variant="outline" className="min-h-11"><Link to="/support" search={{ charger: id, category: "charging" }}>{t("contact.write_us")}</Link></Button>
            </div>
          </Section>
          <Section title={t("share.share_charger")}>
            <Button variant="outline" className="min-h-11 w-full" onClick={() => void share()}><Share2 className="size-4" />{t("share.share_charger")}</Button>
          </Section>
        </div>
      </div>

      {!c.is_demo && <div className="charger-book-bar fixed bottom-0 inset-x-0 z-40 border-t border-border bg-background px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto grid max-w-3xl grid-cols-[auto_minmax(0,1fr)] gap-2">
          <Button asChild variant="outline" size="icon" className="size-12"><a href={directionsUrl} target="_blank" rel="noopener noreferrer" aria-label={t("charger_detail.open_in_maps")} title={t("charger_detail.open_in_maps")}><Navigation className="size-5" /></a></Button>
          <Button disabled={!canBook || book.isPending} onClick={() => setBookingOpen(true)} className="h-auto min-h-12 w-full whitespace-normal py-3 text-center"><Zap className="size-4 shrink-0" />{noPower ? t("power.no_power") : c.is_available ? t("charger_detail.book_slot") : t("charger_detail.unavailable")}</Button>
        </div>
      </div>}

      {!c.is_demo && <Sheet open={bookingOpen} onOpenChange={setBookingOpen}>
        <SheetContent side="bottom" className="charging-flow max-h-[92dvh] overflow-y-auto rounded-t-2xl px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 sm:mx-auto sm:max-w-lg">
          <SheetHeader className="text-start">
            <SheetTitle className="font-display text-lg">{t("charger_detail.book_slot")}</SheetTitle>
            <SheetDescription className="break-words">{c.name}</SheetDescription>
          </SheetHeader>
          <div className="mt-4 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">{t("charger_detail.date")}</label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="min-h-12 w-full justify-start text-start font-normal">
                    <CalIcon className="me-2 size-4" />
                    {date ? formatDate(date) : <span>{t("charger_detail.pick_date")}</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={date} onSelect={(d) => d && setDate(d)} initialFocus className="p-3 pointer-events-auto" disabled={(d) => d < new Date(new Date().setHours(0, 0, 0, 0))} />
                </PopoverContent>
              </Popover>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="book-start" className="mb-1 block text-xs font-medium text-muted-foreground">{t("charger_detail.start")}</label>
                <input id="book-start" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="min-h-12 w-full rounded-md border border-border bg-background px-3 font-mono text-base focus:border-primary focus:outline-none" />
              </div>
              <div>
                <label htmlFor="book-end" className="mb-1 block text-xs font-medium text-muted-foreground">{t("charger_detail.end")}</label>
                <input id="book-end" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="min-h-12 w-full rounded-md border border-border bg-background px-3 font-mono text-base focus:border-primary focus:outline-none" />
              </div>
            </div>
            <div className="rounded-lg border border-border bg-muted p-3">
              <div className="grid grid-cols-[minmax(0,1fr)_96px] items-center gap-3">
                <label htmlFor="book-kwh" className="text-sm text-muted-foreground">{t("charger_detail.estimated_kwh")}</label>
                <input id="book-kwh" type="number" min={5} max={200} value={kwh} onChange={(e) => setKwh(Number(e.target.value) || 20)} className="min-h-11 w-24 rounded-md border border-border bg-background px-3 font-mono text-base focus:border-primary focus:outline-none" />
              </div>
              <p className="flow-amount mt-3 border-t border-border pt-3"><bdi dir="ltr">= {formatMoney(estCost, c.currency, c.country)}</bdi></p>
            </div>
            <Button onClick={() => book.mutate()} disabled={!canBook || book.isPending} className="min-h-12 w-full">
              <Zap className="size-4" />{book.isPending ? t("charger_detail.reserving") : t("charger_detail.reserve_and_pay_later")}
            </Button>
            {book.error && <p role="alert" className="text-sm text-destructive">{friendlyError(book.error, t)}</p>}
          </div>
        </SheetContent>
      </Sheet>}
    </main>
  );
}

function Section({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <details className="charger-section group">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1 text-base font-semibold">{title}</span>
        {aside}
        <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
      </summary>
      <div className="pb-4">{children}</div>
    </details>
  );
}

function combineDateTime(d: Date, time: string) {
  const [h, m] = time.split(":").map(Number);
  const out = new Date(d);
  out.setHours(h ?? 0, m ?? 0, 0, 0);
  return out;
}

function Cell({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="min-w-0 max-w-full rounded-md border border-border bg-secondary px-3 py-2">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div dir="ltr" className="mt-1 flex max-w-full flex-wrap items-center gap-1 break-all font-display text-base font-bold text-secondary-foreground">{icon}{value}</div>
    </div>
  );
}
