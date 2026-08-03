import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, TrendingUp, Zap, Star } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type Charger = Database["public"]["Tables"]["chargers"]["Row"];

export const Route = createFileRoute("/_authenticated/host/")({
  component: HostDashboard,
});

function HostDashboard() {
  const { t } = useTranslation();
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  const { data: chargers = [] } = useQuery({
    queryKey: ["host-chargers", userId],
    queryFn: async (): Promise<Charger[]> => {
      if (!userId) return [];
      const { data, error } = await supabase.from("chargers").select("*").eq("host_id", userId);
      if (error) throw new Error(error.message);
      return data ?? [];
    },
    enabled: !!userId,
  });

  // Simulated aggregate stats (would come from charging_sessions in a real backend)
  const revenue = chargers.length * 42000; // demo
  const sessions = chargers.length * 18;
  const avgRating = chargers.length ? (chargers.reduce((s, c) => s + Number(c.rating ?? 0), 0) / chargers.length).toFixed(1) : "—";
  const occupancy = chargers.length ? Math.min(85, 40 + chargers.length * 6) : 0;

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-block rounded-full bg-secondary px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-primary">
            HOST
          </span>
          <h1 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tighter">
            {t("host.dashboard_title")}
          </h1>
        </div>
        <Link
          to="/host/new"
          className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-3 font-display font-extrabold uppercase text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/90 transition-colors"
        >
          <Plus className="size-4" strokeWidth={3} /> {t("host.add_charger")}
        </Link>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 md:grid-cols-4">
        <Kpi icon={<TrendingUp className="size-5" strokeWidth={2.5} />} label={t("host.revenue_month")} value={`${revenue.toLocaleString()} CLP`} highlight />
        <Kpi icon={<Zap className="size-5" strokeWidth={2.5} />} label={t("host.sessions_month")} value={sessions.toString()} />
        <Kpi icon={<Star className="size-5" strokeWidth={2.5} />} label={t("host.avg_rating")} value={`★ ${avgRating}`} />
        <Kpi icon={<TrendingUp className="size-5" strokeWidth={2.5} />} label={t("host.occupancy")} value={`${occupancy}%`} />
      </div>

      {/* AI Forecast */}
      <div className="mt-6 rounded-2xl border border-border bg-surface p-6">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-primary">
            IA · {t("host.ai_forecast")}
          </span>
          <span className="font-mono text-[10px] text-muted-foreground">30d</span>
        </div>
        <div className="mt-3 font-display text-3xl font-extrabold text-primary">
          {(revenue * 1.15).toLocaleString()} CLP
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("host.forecast_note")}
        </p>
      </div>

      {/* Chargers list */}
      <div className="mt-8">
        <h2 className="mb-4 font-display text-xl font-extrabold uppercase">{t("host.my_chargers")}</h2>
        {chargers.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card p-8 text-center">
            <p className="font-mono text-sm text-muted-foreground">{t("host.no_chargers")}</p>
            <Link to="/host/new" className="mt-4 inline-flex rounded-2xl bg-primary px-4 py-2 font-display font-extrabold uppercase text-primary-foreground hover:bg-primary/90 transition-colors">
              {t("host.add_charger")}
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {chargers.map((c) => (
              <div key={c.id} className="rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/40">
                <div className="flex justify-between">
                  <div>
                    <div className="font-display text-lg font-extrabold uppercase">{c.name}</div>
                    <div className="font-mono text-[10px] uppercase text-muted-foreground">{c.city}, {c.country}</div>
                  </div>
                  <span className={`rounded-lg border px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${c.is_available ? "border-success/50 bg-success/15 text-success" : "border-border bg-muted text-muted-foreground"}`}>
                    {c.is_available ? t("host.on") : t("host.off")}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-xs">
                  <span>{c.power_kw}kW</span>
                  <span>{c.price_per_kwh} {c.currency}</span>
                  <span>{c.connector.toUpperCase()}</span>
                </div>
                <Link
                  to="/host/chargers/$id/qr"
                  params={{ id: c.id }}
                  className="mt-3 inline-block rounded-xl border border-border bg-background px-3 py-1.5 font-mono text-[10px] font-bold uppercase hover:border-primary hover:text-primary transition-colors"
                >
                  {t("host.view_qr")} →
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

function Kpi({ icon, label, value, highlight }: { icon: React.ReactNode; label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`rounded-2xl border p-4 ${highlight ? "border-primary/50 bg-primary text-primary-foreground" : "border-border bg-card"}`}>
      <div className="flex items-center justify-between">
        <span className={`grid size-8 place-items-center rounded-lg border ${highlight ? "border-primary-foreground/30 bg-primary-foreground/10 text-primary-foreground" : "border-border bg-background text-foreground"}`}>{icon}</span>
        <span className={`font-mono text-[9px] uppercase tracking-widest ${highlight ? "text-primary-foreground/70" : "text-muted-foreground"}`}>{label}</span>
      </div>
      <div className="mt-3 font-display text-2xl font-extrabold">{value}</div>
    </div>
  );
}
