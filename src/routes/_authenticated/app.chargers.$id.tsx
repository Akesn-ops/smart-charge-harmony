import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Zap, MapPin, Star, ArrowLeft, Calendar as CalIcon, Heart, Navigation, Share2 } from "lucide-react";
import { toast } from "sonner";
import { getPublicCharger, toggleFavorite, listFavorites } from "@/lib/chargers.functions";
import { createReservation } from "@/lib/reservations.functions";
import { getChargerDetails } from "@/lib/charger-details.functions";
import { ChargerGallery } from "@/components/ChargerGallery";
import { PowerStatusLine } from "@/components/PowerStatus";
import { OpenStatusLine, WeeklyHours } from "@/components/OpeningHours";
import { usePowerStatuses } from "@/hooks/usePowerStatuses";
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
import { ChargingProgress } from "@/components/ChargingProgress";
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

  return (
    <main className={`mx-auto w-full max-w-3xl ${c.is_demo ? "pb-8" : "pb-40"}`}>
      <ChargerGallery photos={(details.data?.photos.map((p) => p.url).filter((url): url is string => Boolean(url)) ?? (c.photo_url ? [c.photo_url] : []))} name={c.name} available={c.is_available} />
      <div className="px-4 py-6 sm:px-6">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <p className="min-w-0 break-words text-sm text-muted-foreground">{c.city}, {c.country}</p>
          <div className="flex shrink-0 gap-2">
          <Button variant="outline" size="icon" onClick={() => void share()} aria-label={t("share.share_charger")} title={t("share.share_charger")}><Share2 className="size-4" /></Button>
          <Button variant="outline" size="icon" onClick={() => toggle.mutate()} disabled={toggle.isPending} aria-label={isFavorite ? t("charger_detail.remove_favorite") : t("charger_detail.add_favorite")} title={isFavorite ? t("charger_detail.remove_favorite") : t("charger_detail.add_favorite")} className={isFavorite ? "border-destructive text-destructive" : ""}><Heart className="size-4" fill={isFavorite ? "currentColor" : "none"} /></Button>
          </div>
        </div>
        <h1 className="mt-4 break-words font-display text-2xl font-bold leading-snug sm:text-3xl">{c.name}</h1>
        {c.is_demo && <DemoTag className="mt-2 text-xs" />}
        {c.is_demo && <p className="mt-2 text-sm text-muted-foreground">{t("demo_charger.note")}</p>}
        <p className="mt-2 flex items-start gap-2 text-sm text-muted-foreground"><MapPin className="mt-0.5 size-4 shrink-0" />{c.address}</p>
        <div className="mt-3"><VerifiedBadge status={c.approval_status} /></div>
        <div className="mt-5 flex flex-wrap gap-2">
          <Cell label={t("driver.power")} value={`${c.power_kw} kW`} />
          <Cell label={t("driver.price")} value={`${formatUsd(c.price_per_kwh, c.currency)}/kWh`} />
          <Cell label={t("driver.connector")} value={c.connector.toUpperCase()} />
        </div>
        <div className="mt-3 flex flex-wrap items-start gap-2">
          <div className="max-w-full rounded-md border border-border bg-secondary px-3 py-2"><OpenStatusLine opening={c.opening} now={now} className="text-sm" /></div>
          <div className="max-w-full rounded-md border border-border bg-secondary px-3 py-2"><PowerStatusLine report={reports.get(id)} now={now} timeZone={c.opening.time_zone} /></div>
        </div>
        {noPower && <p className="mt-2 text-sm text-muted-foreground">{t("power.booking_blocked")}</p>}
        <div className="mt-5"><AcceptedPaymentMethods chargerId={id} compact /></div>
        <p className="mt-3 flex items-center gap-1.5 text-sm"><Star className="size-4 text-primary" />{t("driver.rating")} · {Number(c.rating ?? 0).toFixed(1)}</p>
        {details.isError && <p role="alert" className="mt-3 text-sm text-destructive">{t("common.error_generic")}</p>}
        {details.data?.accessNote && <section className="mt-6 rounded-lg border border-border bg-muted p-5">
          <h2 className="text-sm font-semibold">{t("charger_page.access_note")}</h2>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm">{details.data.accessNote}</p>
        </section>}
        <WeeklyHours opening={c.opening} />
        <section className="mt-6 border-t border-border pt-5">
          <h2 className="text-xs font-semibold text-muted-foreground">{t("charger_page.your_host")}</h2>
          <p className="mt-1 font-display text-lg font-semibold">{details.data?.hostFirstName || t("charger_page.host_unavailable")}</p>
        </section>
        <section className="mt-5 border-t border-border pt-5">
          <h2 className="text-sm font-semibold">{t("charger_page.latest_review")}</h2>
          {details.data?.review ? <div className="mt-2 space-y-2 text-sm">
            <p className="flex items-center gap-1"><Star className="size-4 text-primary" />{details.data.review.rating}/5 · {formatDate(details.data.review.created_at)}</p>
            {details.data.review.comment && <p className="whitespace-pre-wrap break-words text-muted-foreground">{details.data.review.comment}</p>}
          </div> : <p className="mt-2 text-sm text-muted-foreground">{t("charger_page.no_reviews")}</p>}
        </section>
        {c.description && <p className="mt-5 text-sm text-muted-foreground">{c.description}</p>}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button asChild variant="outline"><a href={`https://www.google.com/maps/dir/?api=1&destination=${c.latitude},${c.longitude}`} target="_blank" rel="noopener noreferrer"><Navigation className="size-4" />{t("charger_detail.open_in_maps")}</a></Button>
          <WhatsAppHelp compact context={`${APP_NAME}: ${c.name}`} />
          <Button asChild variant="outline"><Link to="/support" search={{ charger: id, category: "charging" }}>{t("contact.write_us")}</Link></Button>
        </div>
        {bookingOpen && !c.is_demo && <div id="charger-booking" className="charging-flow mt-8 scroll-mt-6 border-t border-border pt-6">
          <ChargingProgress step={1} />
          <div className="font-display text-lg font-semibold">
            {t("charger_detail.book_slot")}
          </div>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-muted-foreground">{t("charger_detail.date")}</label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-start rounded-xl border-border bg-background text-start font-normal">
                    <CalIcon className="me-2 size-4" />
                    {date ? formatDate(date) : <span>{t("charger_detail.pick_date")}</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={date} onSelect={(d) => d && setDate(d)} initialFocus className="p-3 pointer-events-auto" disabled={(d) => d < new Date(new Date().setHours(0, 0, 0, 0))} />
                </PopoverContent>
              </Popover>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-muted-foreground">{t("charger_detail.start")}</label>
                <input type="time" aria-label={t("charger_detail.start")} value={startTime} onChange={(e) => setStartTime(e.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-muted-foreground">{t("charger_detail.end")}</label>
                <input type="time" aria-label={t("charger_detail.end")} value={endTime} onChange={(e) => setEndTime(e.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" />
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-[minmax(0,1fr)_96px] items-center gap-3">
            <label className="font-mono text-xs text-muted-foreground">{t("charger_detail.estimated_kwh")}</label>
            <input
              aria-label={t("charger_detail.estimated_kwh")}
              type="number"
              min={5}
              max={200}
              value={kwh}
              onChange={(e) => setKwh(Number(e.target.value) || 20)}
              className="w-24 rounded-xl border border-border bg-background px-3 py-1.5 font-mono text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
            />
            <span className="flow-amount col-span-2 border-t border-border pt-4"><bdi dir="ltr">= {formatMoney(estCost, c.currency, c.country)}</bdi></span>
          </div>
          <Button onClick={() => book.mutate()} disabled={!c.is_available || noPower || book.isPending} className="mt-4 w-full">
            <Zap className="size-4" />{book.isPending ? t("charger_detail.reserving") : t("charger_detail.reserve_and_pay_later")}
          </Button>
          {book.error && <p className="mt-2 font-mono text-xs text-destructive">{friendlyError(book.error, t)}</p>}
        </div>}
      </div>
      {!c.is_demo && <div className="charger-book-bar fixed bottom-0 inset-x-0 z-40 border-t border-border bg-background px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-3xl space-y-2">
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><p className="min-w-0 text-xs text-muted-foreground">{t("charger_page.typical_charge")}</p><p className="font-display text-base font-bold text-primary"><bdi dir="ltr">{formatUsd(roundMoney(Number(c.price_per_kwh) * 30), c.currency)}</bdi></p></div>
          <Button disabled={!c.is_available || noPower || book.isPending} onClick={() => { setBookingOpen(true); requestAnimationFrame(() => document.getElementById("charger-booking")?.scrollIntoView({ behavior: "smooth", block: "center" })); }} className="h-auto min-h-12 w-full whitespace-normal py-3 text-center"><Zap className="size-4 shrink-0" />{noPower ? t("power.no_power") : c.is_available ? t("charger_detail.book_slot") : t("charger_detail.unavailable")}</Button>
        </div>
      </div>}
    </main>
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
