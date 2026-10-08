import { createFileRoute, Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { getNetworkSummary } from "@/lib/chargers.functions";
import { formatUsd } from "@/lib/country";
import { Zap, MapPin, Calendar, Wallet, ArrowRight } from "lucide-react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Logo } from "@/components/Logo";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "EV charging in Beirut, Tripoli & Sidon | ChargeLink Lebanon" },
      { name: "description", content: "Find, book and pay for EV charging points across Lebanon: Beirut, Tripoli and Sidon. AI picks the best charger for you." },
      { property: "og:title", content: "EV charging in Beirut, Tripoli & Sidon | ChargeLink Lebanon" },
      { property: "og:description", content: "Lebanon's EV charging marketplace. Share your charger or find the best one in seconds." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://smart-charge-harmony.lovable.app/" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://smart-charge-harmony.lovable.app/" }],
  }),
  component: Landing,
});

function Landing() {
  const { t } = useTranslation();
  const { data: network } = useQuery({ queryKey: ["network-summary"], queryFn: () => getNetworkSummary() });

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Nav */}
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <Logo />
          <div className="flex items-center gap-4">
            <LanguageSwitcher />
            <Link
              to="/auth"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 font-bold uppercase text-xs text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              {t("auth.sign_in")} <ArrowRight className="size-3.5" strokeWidth={3} />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border">
        {/* Background glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[900px] rounded-full bg-ocean-light/25 blur-[160px] pointer-events-none" />

        <div className="relative mx-auto grid max-w-7xl gap-8 px-4 py-16 md:grid-cols-2 md:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-secondary/40 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-primary">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
              </span>
              BEIRUT · TRIPOLI · SIDON
            </span>
            <h1 className="mt-6 font-display text-5xl font-extrabold leading-[1.05] tracking-tighter md:text-7xl">
              {t("landing.hero_title")} <span className="text-primary">EV</span>
            </h1>
            <p className="mt-6 max-w-lg text-lg text-teal-glow">
              {t("landing.hero_subtitle")}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/auth"
                className="rounded-2xl inline-flex items-center gap-2 bg-primary px-6 py-4 font-display font-extrabold uppercase text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/90 transition-colors"
              >
                <Zap className="size-5" strokeWidth={3} /> {t("landing.cta_driver")}
              </Link>
              <Link
                to="/auth"
                className="rounded-2xl inline-flex items-center gap-2 border border-primary/50 px-6 py-4 font-display font-extrabold uppercase text-primary hover:bg-primary/10 transition-colors"
              >
                {t("landing.cta_host")}
              </Link>
            </div>
          </div>

          {/* Live network card */}
          <div className="relative">
            <div className="rounded-3xl border border-white/10 bg-surface/60 p-6 shadow-2xl backdrop-blur-2xl">
              <div className="mb-6 flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{t("landing.live_network")}</span>
                <span className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-primary">
                  <span className="size-2 rounded-full bg-primary shadow-[0_0_10px_rgba(92,189,185,0.9)]" /> {t("landing.online")}
                </span>
              </div>

              <div className="flex items-start justify-between">
                <div>
                  <p className="font-mono text-sm text-primary">{t("landing.active_stations")}</p>
                  <h2 className="font-display text-4xl font-extrabold text-foreground">{network ? network.count : "—"}</h2>
                </div>
                <div className="grid size-12 place-items-center rounded-xl bg-primary/15 text-primary">
                  <Zap className="size-6" strokeWidth={2.5} />
                </div>
              </div>

              <div className="mt-6 space-y-3">
                {network && network.examples.length === 0 && (
                  <p className="rounded-xl border border-white/10 bg-surface/50 p-4 text-sm text-muted-foreground">{t("landing.no_stations")}</p>
                )}
                {network?.examples.map((c) => (
                  <StationRow
                    key={c.id}
                    code={(c.city ?? c.name).slice(0, 2).toUpperCase()}
                    name={c.name}
                    status={t("landing.available")}
                    power={`${c.power_kw}kW`}
                    price={formatUsd(c.price_per_kwh)}
                    available
                  />
                ))}
              </div>

              <div className="mt-6 border-t border-white/10 pt-6">
                <div className="flex items-end gap-2 h-20">
                  <div className="flex-1 rounded-t bg-teal-glow/30 h-[40%]" />
                  <div className="flex-1 rounded-t bg-teal-glow/50 h-[65%]" />
                  <div className="flex-1 rounded-t bg-primary h-[90%]" />
                  <div className="flex-1 rounded-t bg-teal-glow/50 h-[55%]" />
                  <div className="flex-1 rounded-t bg-teal-glow/30 h-[30%]" />
                </div>
                <div className="flex justify-between mt-2 text-teal-glow text-[10px] uppercase tracking-widest font-medium">
                  <span>{t("day.mon")}</span><span>{t("day.tue")}</span><span>{t("day.wed")}</span><span>{t("day.thu")}</span><span>{t("day.fri")}</span>
                </div>
              </div>
            </div>

            {/* Decorative glows */}
            <div className="absolute -top-6 -right-6 h-24 w-24 rounded-full bg-primary/10 blur-xl" />
            <div className="absolute -bottom-10 -left-10 h-32 w-32 bg-teal-glow/20 rounded-full blur-2xl" />
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-7xl px-4 py-16">
          <h2 className="font-display text-3xl font-extrabold uppercase tracking-tight md:text-4xl">
            {t("landing.how_title")}
          </h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <Step icon={<MapPin className="size-6" strokeWidth={2.5} />} num="01" title={t("landing.how_1")} desc={t("landing.how_1_desc")} />
            <Step icon={<Calendar className="size-6" strokeWidth={2.5} />} num="02" title={t("landing.how_2")} desc={t("landing.how_2_desc")} />
            <Step icon={<Wallet className="size-6" strokeWidth={2.5} />} num="03" title={t("landing.how_3")} desc={t("landing.how_3_desc")} />
          </div>
        </div>
      </section>

      {/* Host CTA */}
      <section className="border-b border-border">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-16 md:grid-cols-[2fr_1fr] md:items-end">
          <div>
            <span className="inline-block rounded-full border border-primary/30 bg-secondary/40 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-primary">
              HOST
            </span>
            <h2 className="mt-4 font-display text-3xl font-extrabold uppercase tracking-tight md:text-5xl">
              {t("landing.hosts_title")}
            </h2>
            <p className="mt-4 max-w-xl text-muted-foreground">{t("landing.hosts_desc")}</p>
          </div>
          <Link
            to="/auth"
            className="rounded-2xl inline-flex items-center justify-center gap-2 bg-primary px-6 py-4 font-display font-extrabold uppercase text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            {t("landing.cta_host")} <ArrowRight className="size-4" strokeWidth={3} />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer>
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-8">
          <Logo />
          <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
            {t("landing.footer_note")}
          </p>
          <Link to="/legal" className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground underline hover:text-primary">{t("legal.link")}</Link>
          <LanguageSwitcher />
        </div>
      </footer>
    </div>
  );
}

function StationRow({ code, name, status, power, price, available }: { code: string; name: string; status: string; power: string; price: string; available: boolean }) {
  return (
    <div className={`flex items-center justify-between rounded-xl border border-white/10 p-3 transition-colors ${available ? "bg-surface/80" : "bg-surface/50 opacity-70"}`}>
      <div className="flex items-center gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-lg bg-primary/15 text-primary font-bold text-sm">
          {code}
        </div>
        <div>
          <p className="font-display text-sm font-bold uppercase">{name}</p>
          <p className="font-mono text-[10px] text-muted-foreground">{status} • {power}</p>
        </div>
      </div>
      <div className="text-right">
        <p className="font-mono text-sm font-bold text-primary">{price}</p>
        <p className="font-mono text-[9px] text-muted-foreground">/kWh</p>
      </div>
    </div>
  );
}

function Step({ icon, num, title, desc }: { icon: React.ReactNode; num: string; title: string; desc: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-6 transition-colors hover:border-primary/40">
      <div className="mb-4 flex items-center justify-between">
        <span className="grid size-10 place-items-center rounded-xl bg-primary/15 border border-primary/30 text-primary">{icon}</span>
        <span className="font-mono text-xs text-muted-foreground">{num}</span>
      </div>
      <h3 className="font-display text-xl font-extrabold uppercase">{title}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{desc}</p>
    </div>
  );
}
