import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Car, Building2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { chooseRole } from "@/lib/roles.functions";
import { Logo } from "@/components/Logo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { HostProposal } from "@/components/HostProposal";
import { APP_NAME } from "@/lib/brand";
import { redirectSearch } from "@/lib/auth-redirect";

export const Route = createFileRoute("/_authenticated/onboarding")({
  validateSearch: redirectSearch,
  head: () => ({
    meta: [
      { title: `Choose your role | ${APP_NAME}` },
      { name: "description", content: "Start as a driver to charge your EV, or as a host to earn from your charging point in your country." },
      { property: "og:title", content: `Choose your role | ${APP_NAME}` },
      { property: "og:description", content: "Start as a driver to charge your EV, or as a host to earn from your charging point in your country." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Onboarding,
});

function Onboarding() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const chooseRoleFn = useServerFn(chooseRole);
  const { redirect } = Route.useSearch();

  const choose = async (role: "driver" | "host") => {
    await chooseRoleFn({ data: { role } });
    // Return to the page that asked for sign-in (e.g. a shared charger) when it fits the chosen role.
    const home = role === "driver" ? "/app" : "/host";
    if (redirect && (redirect.startsWith(home) || redirect.startsWith("/admin"))) void navigate({ href: redirect });
    else void navigate({ to: home });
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
        <span className="inline-block rounded-full bg-secondary px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-primary">
          {t("common.onboarding")}
        </span>
        <h1 className="mt-4 font-display text-4xl font-extrabold tracking-tighter md:text-5xl">
          {t("role.choose_title")}
        </h1>
        <p className="mt-2 text-muted-foreground">{t("role.choose_sub")}</p>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <button
            onClick={() => choose("driver")}
            className="group rounded-3xl border border-primary/50 bg-primary p-8 text-start shadow-lg shadow-primary/15 transition-all hover:-translate-y-1 hover:shadow-xl hover:shadow-primary/25"
          >
            <Car className="size-10 text-primary-foreground" strokeWidth={2.5} />
            <h2 className="mt-4 font-display text-2xl font-extrabold uppercase text-primary-foreground">{t("role.driver_title")}</h2>
            <p className="mt-2 text-sm text-primary-foreground/80">{t("role.driver_desc")}</p>
          </button>

          <button
            onClick={() => choose("host")}
            className="group rounded-3xl border border-border bg-surface p-8 text-start transition-all hover:-translate-y-1 hover:border-primary/50 hover:bg-surface/80"
          >
            <Building2 className="size-10 text-primary" strokeWidth={2.5} />
            <h2 className="mt-4 font-display text-2xl font-extrabold uppercase text-foreground">{t("role.host_title")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{t("role.host_desc")}</p>
          </button>
        </div>
        <HostProposal />
      </main>
    </div>
  );
}
