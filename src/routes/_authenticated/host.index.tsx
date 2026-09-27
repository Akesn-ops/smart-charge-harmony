import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { Plus, TrendingUp, Zap, Star } from "lucide-react";
import { toast } from "sonner";
import { getHostChargers, toggleChargerAvailability, getHostStats } from "@/lib/chargers.functions";
import { HowItWorks } from "@/components/HowItWorks";
import type { Database } from "@/integrations/supabase/types";
import { formatUsd } from "@/lib/country";

type Charger = Omit<Database["public"]["Tables"]["chargers"]["Row"], "qr_code">;

export const Route = createFileRoute("/_authenticated/host/")({
  head: () => ({
    meta: [
      { title: "Host dashboard | ChargeLink Lebanon" },
      { name: "description", content: "Manage your chargers, availability, monthly earnings and ratings in Lebanon from one dashboard." },
      { property: "og:title", content: "Host dashboard | ChargeLink Lebanon" },
      { property: "og:description", content: "Manage your chargers, availability, monthly earnings and ratings in Lebanon from one dashboard." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HostDashboard,
});

function HostDashboard() {
  const { t } = useTranslation();
  const listFn = useServerFn(getHostChargers);
  const { data: chargers = [], refetch } = useQuery({
    queryKey: ["host-chargers"],
    queryFn: () => listFn(),
  });

  const toggleFn = useServerFn(toggleChargerAvailability);
  const toggle = useMutation({
    mutationFn: ({ id, is_available }: { id: string; is_available: boolean }) => toggleFn({ data: { id, is_available } }),
    onSuccess: (_, vars) => {
      toast.success(vars.is_available ? t("host.charger_enabled") : t("host.charger_disabled"));
      void refetch();
    },
    onError: (err) => toast.error((err as Error).message),
  });

  const statsFn = useServerFn(getHostStats);
  const { data: stats } = useQuery({ queryKey: ["host-stats"], queryFn: () => statsFn() });
  const noData = t("host.no_data_yet");

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-block rounded-full bg-secondary px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-primary">
            HOST
          </span>
          <h1 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tighter">{t("host.dashboard_title")}</h1>
        </div>
        <Link
          to="/host/new"
          className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-3 font-display font-extrabold uppercase text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/90 transition-colors"
        >
          <Plus className="size-4" strokeWidth={3} /> {t("host.add_charger")}
        </Link>
      </div>

      <div className="mb-6">
        <HowItWorks role="host" />
      </div>



      <div className="grid gap-4 md:grid-cols-4">
        <Kpi icon={<TrendingUp className="size-5" strokeWidth={2.5} />} label={t("host.revenue_month")} value={stats?.revenue != null ? formatUsd(stats.revenue) : "—"} hint={stats && stats.revenue == null ? noData : undefined} highlight />
        <Kpi icon={<Zap className="size-5" strokeWidth={2.5} />} label={t("host.sessions_month")} value={stats?.sessions != null ? String(stats.sessions) : "—"} hint={stats && stats.sessions == null ? noData : undefined} />
        <Kpi icon={<Star className="size-5" strokeWidth={2.5} />} label={t("host.avg_rating")} value={stats?.avgRating != null ? `★ ${stats.avgRating.toFixed(1)}` : "—"} hint={stats && stats.avgRating == null ? noData : undefined} />
        <Kpi icon={<TrendingUp className="size-5" strokeWidth={2.5} />} label={t("host.occupancy")} value={stats?.occupancy != null ? `${stats.occupancy.toFixed(0)}%` : "—"} hint={stats && stats.occupancy == null ? noData : undefined} />
      </div>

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
              <ChargerCard key={c.id} charger={c} onToggle={() => toggle.mutate({ id: c.id, is_available: !c.is_available })} isPending={toggle.isPending} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

function ChargerCard({ charger: c, onToggle, isPending }: { charger: Charger; onToggle: () => void; isPending: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/40">
      <div className="flex justify-between">
        <div>
          <div className="font-display text-lg font-extrabold uppercase">{c.name}</div>
          <div className="font-mono text-[10px] uppercase text-muted-foreground">{c.city}, {c.country}</div>
        </div>
        <button
          onClick={onToggle}
          disabled={isPending}
          className={`rounded-lg border px-2 py-0.5 font-mono text-[9px] font-bold uppercase transition-colors ${c.is_available ? "border-success/50 bg-success/15 text-success" : "border-border bg-muted text-muted-foreground"}`}
        >
          {c.is_available ? t("host.on") : t("host.off")}
        </button>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-xs">
        <span>{c.power_kw}kW</span>
        <span>{formatUsd(c.price_per_kwh)}/kWh</span>
        <span>{c.connector.toUpperCase()}</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link
          to="/host/chargers/$id/qr"
          params={{ id: c.id }}
          className="inline-block rounded-xl border border-border bg-background px-3 py-1.5 font-mono text-[10px] font-bold uppercase hover:border-primary hover:text-primary transition-colors"
        >
          {t("host.view_qr")} →
        </Link>
        <Link
          to="/host/chargers/$id/edit"
          params={{ id: c.id }}
          className="inline-block rounded-xl border border-border bg-background px-3 py-1.5 font-mono text-[10px] font-bold uppercase hover:border-primary hover:text-primary transition-colors"
        >
          {t("host.form.edit_location")}
        </Link>
      </div>
    </div>
  );
}

function Kpi({ icon, label, value, hint, highlight }: { icon: React.ReactNode; label: string; value: string; hint?: string; highlight?: boolean }) {
  return (
    <div className={`rounded-2xl border p-4 ${highlight ? "border-primary/50 bg-primary text-primary-foreground" : "border-border bg-card"}`}>
      <div className="flex items-center justify-between">
        <span className={`grid size-8 place-items-center rounded-lg border ${highlight ? "border-primary-foreground/30 bg-primary-foreground/10 text-primary-foreground" : "border-border bg-background text-foreground"}`}>{icon}</span>
        <span className={`font-mono text-[9px] uppercase tracking-widest ${highlight ? "text-primary-foreground/70" : "text-muted-foreground"}`}>{label}</span>
      </div>
      <div className="mt-3 font-display text-2xl font-extrabold">{value}</div>
      {hint && <div className={`mt-1 font-mono text-[10px] ${highlight ? "text-primary-foreground/70" : "text-muted-foreground"}`}>{hint}</div>}
    </div>
  );
}
