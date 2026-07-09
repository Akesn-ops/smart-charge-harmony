import { createFileRoute, Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Zap, MapPin, Calendar, Wallet } from "lucide-react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Logo } from "@/components/Logo";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ChargeLink — Marketplace global de carga eléctrica" },
      { name: "description", content: "Encuentra, reserva y paga puntos de carga EV en Chile, Líbano y el mundo. IA que elige el mejor cargador para ti." },
      { property: "og:title", content: "ChargeLink — Energía que fluye con precisión" },
      { property: "og:description", content: "Marketplace global de carga EV. Comparte tu cargador o encuentra el mejor en segundos." },
    ],
  }),
  component: Landing,
});

function Landing() {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Nav */}
      <header className="border-b-2 border-ink">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <Logo />
          <div className="flex items-center gap-4">
            <LanguageSwitcher />
            <Link
              to="/auth"
              className="brut bg-electric px-4 py-2 font-bold uppercase text-xs text-ink hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[2px_2px_0_0_#0A0A0A] transition-all"
            >
              {t("auth.sign_in")}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b-2 border-ink bg-electric">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-16 md:grid-cols-2 md:py-24">
          <div>
            <span className="inline-block bg-ink px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-electric">
              CL · LB · GLOBAL
            </span>
            <h1 className="mt-6 font-display text-5xl font-extrabold leading-[0.95] tracking-tighter md:text-7xl">
              {t("landing.hero_title")}
            </h1>
            <p className="mt-6 max-w-lg text-lg text-ink/80">
              {t("landing.hero_subtitle")}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/auth"
                className="brut-lg inline-flex items-center gap-2 bg-ink px-6 py-4 font-display font-extrabold uppercase text-background hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[4px_4px_0_0_#0A0A0A] transition-all"
              >
                <Zap className="size-5" strokeWidth={3} /> {t("landing.cta_driver")}
              </Link>
              <Link
                to="/auth"
                className="brut-lg inline-flex items-center gap-2 bg-background px-6 py-4 font-display font-extrabold uppercase text-ink hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[4px_4px_0_0_#0A0A0A] transition-all"
              >
                {t("landing.cta_host")}
              </Link>
            </div>
          </div>
          <div className="relative">
            <div className="brut-lg bg-background p-6">
              <div className="mb-4 flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Live network</span>
                <span className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-success">
                  <span className="size-2 bg-success animate-pulse" /> Online
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Stat label="Cargadores" value="10+" />
                <Stat label="Ciudades" value="4" />
                <Stat label="Países" value="2" />
                <Stat label="IA-picks" value="24/7" />
              </div>
              <div className="mt-4 brut-inset bg-ink p-4">
                <div className="font-mono text-[10px] uppercase text-muted-foreground">Ejemplo</div>
                <div className="mt-1 font-display text-xl font-bold text-electric">Hub Providencia</div>
                <div className="mt-1 font-mono text-xs text-background">150kW CCS · 280 CLP/kWh</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-b-2 border-ink">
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
      <section className="border-b-2 border-ink bg-ink">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-16 md:grid-cols-[2fr_1fr] md:items-end">
          <div>
            <span className="inline-block bg-electric px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-ink">
              HOST
            </span>
            <h2 className="mt-4 font-display text-3xl font-extrabold uppercase tracking-tight text-background md:text-5xl">
              {t("landing.hosts_title")}
            </h2>
            <p className="mt-4 max-w-xl text-background/70">{t("landing.hosts_desc")}</p>
          </div>
          <Link
            to="/auth"
            className="brut-lg inline-flex items-center justify-center bg-electric px-6 py-4 font-display font-extrabold uppercase text-ink"
          >
            {t("landing.cta_host")}
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-background">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-8">
          <Logo />
          <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
            {t("landing.footer_note")}
          </p>
          <LanguageSwitcher />
        </div>
      </footer>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="brut-inset bg-background p-3">
      <div className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="mt-1 font-display text-2xl font-extrabold">{value}</div>
    </div>
  );
}

function Step({ icon, num, title, desc }: { icon: React.ReactNode; num: string; title: string; desc: string }) {
  return (
    <div className="brut bg-card p-6">
      <div className="mb-4 flex items-center justify-between">
        <span className="grid size-10 place-items-center bg-electric border-2 border-ink text-ink">{icon}</span>
        <span className="font-mono text-xs text-muted-foreground">{num}</span>
      </div>
      <h3 className="font-display text-xl font-extrabold uppercase">{title}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{desc}</p>
    </div>
  );
}
