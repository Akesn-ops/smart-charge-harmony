import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Zap, MapPin, Star, ArrowLeft } from "lucide-react";
import { getPublicCharger } from "@/lib/chargers.functions";
import { createReservation } from "@/lib/reservations.functions";

export const Route = createFileRoute("/_authenticated/app/chargers/$id")({
  component: ChargerDetail,
});

function ChargerDetail() {
  const { t } = useTranslation();
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [kwh, setKwh] = useState(20);
  const getCharger = useServerFn(getPublicCharger);
  const { data: c, isLoading } = useQuery({
    queryKey: ["charger", id],
    queryFn: () => getCharger({ data: { id } }),
  });

  const bookFn = useServerFn(createReservation);
  const book = useMutation({
    mutationFn: () => {
      const now = new Date();
      const later = new Date(now.getTime() + 60 * 60 * 1000);
      return bookFn({
        data: {
          charger_id: id,
          start_at: now.toISOString(),
          end_at: later.toISOString(),
          estimated_kwh: kwh,
        },
      });
    },
    onSuccess: (r) => navigate({ to: "/app/reservations/$id", params: { id: r!.id } }),
  });

  if (isLoading || !c) {
    return <div className="p-10 text-center font-mono text-xs uppercase text-muted-foreground">{t("common.loading")}</div>;
  }

  const estCost = Math.round(Number(c.price_per_kwh) * kwh);

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6">
      <Link to="/app" className="mb-4 inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-muted-foreground hover:text-foreground transition-colors">
        <ArrowLeft className="size-3" /> {t("charger_detail.back")}
      </Link>
      <div className="rounded-2xl border border-border bg-card p-6 shadow-lg shadow-primary/5">
        <span className="inline-block rounded-lg bg-surface px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-primary">
          {c.city}, {c.country}
        </span>
        <h1 className="mt-3 font-display text-3xl font-extrabold uppercase tracking-tight">{c.name}</h1>
        {c.description && <p className="mt-2 text-sm text-muted-foreground">{c.description}</p>}
        <div className="mt-3 inline-flex items-center gap-1 font-mono text-xs text-muted-foreground">
          <MapPin className="size-3.5" /> {c.address}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Cell label={t("driver.power")} value={`${c.power_kw} kW`} />
          <Cell label={t("driver.price")} value={`${c.price_per_kwh} ${c.currency}/kWh`} />
          <Cell label={t("driver.connector")} value={c.connector.toUpperCase()} />
          <Cell label={t("driver.rating")} value={`★ ${Number(c.rating ?? 0).toFixed(1)}`} icon={<Star className="size-3" />} />
        </div>

        <div className="mt-6 rounded-2xl border border-border bg-background p-4">
          <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            {t("charger_detail.instant_reservation")}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="font-mono text-xs text-muted-foreground">{t("charger_detail.estimated_kwh")}</label>
            <input
              type="number"
              min={5}
              max={100}
              value={kwh}
              onChange={(e) => setKwh(Number(e.target.value) || 20)}
              className="w-24 rounded-xl border border-border bg-background px-3 py-1.5 font-mono text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
            />
            <span className="font-display text-lg font-extrabold text-primary">= {estCost.toLocaleString()} {c.currency}</span>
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

function Cell({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-border bg-background p-3">
      <div className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="mt-1 inline-flex items-center gap-1 font-display text-base font-extrabold">{icon}{value}</div>
    </div>
  );
}
