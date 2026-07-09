import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Car, Building2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/Logo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";

export const Route = createFileRoute("/_authenticated/onboarding")({
  component: Onboarding,
});

function Onboarding() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const choose = async (role: "driver" | "host") => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from("user_roles").upsert({ user_id: user.id, role }, { onConflict: "user_id,role" });
    void navigate({ to: role === "driver" ? "/app" : "/host" });
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <Logo />
          <LanguageSwitcher />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-16">
        <span className="inline-block bg-electric px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-ink">
          Onboarding
        </span>
        <h1 className="mt-4 font-display text-4xl font-extrabold tracking-tighter md:text-5xl">
          {t("role.choose_title")}
        </h1>
        <p className="mt-2 text-muted-foreground">{t("role.choose_sub")}</p>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <button
            onClick={() => choose("driver")}
            className="brut-lg group bg-electric p-8 text-left hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[3px_3px_0_0_#0A0A0A] transition-all"
          >
            <Car className="size-10 text-ink" strokeWidth={2.5} />
            <h2 className="mt-4 font-display text-2xl font-extrabold uppercase text-ink">{t("role.driver_title")}</h2>
            <p className="mt-2 text-sm text-ink/80">{t("role.driver_desc")}</p>
          </button>

          <button
            onClick={() => choose("host")}
            className="brut-lg group bg-ink p-8 text-left hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[3px_3px_0_0_#0A0A0A] transition-all"
          >
            <Building2 className="size-10 text-electric" strokeWidth={2.5} />
            <h2 className="mt-4 font-display text-2xl font-extrabold uppercase text-background">{t("role.host_title")}</h2>
            <p className="mt-2 text-sm text-background/80">{t("role.host_desc")}</p>
          </button>
        </div>
      </main>
    </div>
  );
}
