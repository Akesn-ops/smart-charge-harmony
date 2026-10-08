import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { format } from "date-fns";
import { Zap, MapPin, Star, ArrowLeft, Calendar as CalIcon, Heart, Navigation } from "lucide-react";
import { getPublicCharger, toggleFavorite, listFavorites } from "@/lib/chargers.functions";
import { createReservation } from "@/lib/reservations.functions";
import { getProfile } from "@/lib/profiles.functions";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { VerifiedBadge, WhatsAppHelp } from "@/components/Support";
import { AcceptedPaymentMethods } from "@/components/PaymentMethods";
import { formatUsd, formatMoney, roundMoney } from "@/lib/country";

export const Route = createFileRoute("/_authenticated/app/chargers/$id")({
  head: () => ({
    meta: [
      { title: "Charger details | ChargeLink Lebanon" },
      { name: "description", content: "Price per kWh, power, connector, ratings and slot booking for this charging point in Lebanon." },
      { property: "og:title", content: "Charger details | ChargeLink Lebanon" },
      { property: "og:description", content: "Price per kWh, power, connector, ratings and slot booking for this charging point in Lebanon." },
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
  const { data: c, isLoading } = useQuery({
    queryKey: ["charger", id],
    queryFn: () => getCharger({ data: { id } }),
  });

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
    onSuccess: (r) => navigate({ to: "/app/reservations/$id", params: { id: r!.id } }),
  });

  const estCost = useMemo(() => roundMoney(Number(c?.price_per_kwh ?? 0) * kwh), [c, kwh]);

  if (isLoading || !c) {
    return <div className="p-10 text-center font-mono text-xs uppercase text-muted-foreground">{t("common.loading")}</div>;
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6">
      <Link to="/app" className="mb-4 inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-muted-foreground hover:text-foreground transition-colors">
        <ArrowLeft className="size-3" /> {t("charger_detail.back")}
      </Link>
      <div className="rounded-2xl border border-border bg-card p-6 shadow-lg shadow-primary/5">
        {c.photo_url && <img src={c.photo_url} alt={c.name} className="mb-4 h-48 w-full rounded-xl object-cover" />}
        <div className="flex items-start justify-between gap-3">
          <span className="inline-block rounded-lg bg-surface px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-primary">
            {c.city}, {c.country}
          </span>
          <button
            onClick={() => toggle.mutate()}
            disabled={toggle.isPending}
            aria-label={isFavorite ? t("charger_detail.remove_favorite") : t("charger_detail.add_favorite")}
            className={`grid size-9 place-items-center rounded-2xl border transition-colors ${isFavorite ? "border-destructive bg-destructive text-destructive-foreground" : "border-border bg-background hover:border-primary"}`}
          >
            <Heart className="size-4" fill={isFavorite ? "currentColor" : "none"} strokeWidth={2.5} />
          </button>
        </div>
        <h1 className="mt-3 font-display text-3xl font-extrabold uppercase tracking-tight">{c.name}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <VerifiedBadge status={c.approval_status} />
          <WhatsAppHelp compact context={`ChargeLink: ${c.name}`} />
          <Link to="/support" search={{ charger: id, category: "charging" }} className="inline-flex items-center rounded-2xl border border-border bg-surface px-3 py-1.5 font-mono text-[10px] font-bold uppercase hover:border-primary hover:text-primary">{t("contact.write_us")}</Link>
        </div>
        {c.description && <p className="mt-2 text-sm text-muted-foreground">{c.description}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground">
            <MapPin className="size-3.5" /> {c.address}
          </span>
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${c.latitude},${c.longitude}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wide transition-colors hover:border-primary hover:text-primary"
          >
            <Navigation className="size-3" strokeWidth={2.5} /> {t("charger_detail.open_in_maps")}
          </a>
        </div>


        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Cell label={t("driver.power")} value={`${c.power_kw} kW`} />
          <Cell label={t("driver.price")} value={`${formatUsd(c.price_per_kwh)}/kWh`} />
          <Cell label={t("driver.connector")} value={c.connector.toUpperCase()} />
          <Cell label={t("driver.rating")} value={`★ ${Number(c.rating ?? 0).toFixed(1)}`} icon={<Star className="size-3" />} />
        </div>

        <div className="mt-6"><AcceptedPaymentMethods chargerId={id} /></div>

        <div className="mt-6 rounded-2xl border border-border bg-background p-4">
          <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            {t("charger_detail.book_slot")}
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-muted-foreground">{t("charger_detail.date")}</label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-start rounded-xl border-border bg-background text-left font-normal">
                    <CalIcon className="mr-2 size-4" />
                    {date ? format(date, "PPP") : <span>{t("charger_detail.pick_date")}</span>}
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
                <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-muted-foreground">{t("charger_detail.end")}</label>
                <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" />
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <label className="font-mono text-xs text-muted-foreground">{t("charger_detail.estimated_kwh")}</label>
            <input
              type="number"
              min={5}
              max={200}
              value={kwh}
              onChange={(e) => setKwh(Number(e.target.value) || 20)}
              className="w-24 rounded-xl border border-border bg-background px-3 py-1.5 font-mono text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
            />
            <span className="font-display text-lg font-extrabold text-primary">= {formatMoney(estCost)}</span>
          </div>
          <button
            onClick={() => book.mutate()}
            disabled={!c.is_available || book.isPending}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 font-display font-extrabold uppercase text-primary-foreground disabled:opacity-50 hover:bg-primary/90 transition-colors"
          >
            <Zap className="size-4" strokeWidth={3} />
            {book.isPending ? t("charger_detail.reserving") : c.is_available ? t("charger_detail.reserve_and_pay_later") : t("charger_detail.unavailable")}
          </button>
          {book.error && <p className="mt-2 font-mono text-xs text-destructive">{(book.error as Error).message}</p>}
        </div>
      </div>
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
    <div className="rounded-xl border border-border bg-background p-3">
      <div className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="mt-1 inline-flex items-center gap-1 font-display text-base font-extrabold">{icon}{value}</div>
    </div>
  );
}
