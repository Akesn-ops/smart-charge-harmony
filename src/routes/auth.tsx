import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/Logo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { CountryPicker } from "@/components/CountryPicker";
import { useCountry } from "@/components/CountryProvider";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/lib/brand";
import { SITE_URL } from "@/lib/share-meta";
import { friendlyError } from "@/lib/errors";
import { redirectSearch } from "@/lib/auth-redirect";

export const Route = createFileRoute("/auth")({
  validateSearch: redirectSearch,
  head: () => ({
    meta: [
      { title: `Sign in | ${APP_NAME}` },
      { name: "description", content: `Sign in to ${APP_NAME} to book EV chargers and manage your own charging points.` },
      { property: "og:title", content: `Sign in | ${APP_NAME}` },
      { property: "og:description", content: `Sign in to ${APP_NAME} to book EV chargers and manage your own charging points.` },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_URL}/auth` },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/auth` }],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const search = Route.useSearch();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { countries, visitor } = useCountry();
  // The country suggested from where the visitor is; one tap confirms it and the list changes it.
  const [chosen, setCountry] = useState<string>();
  const country = chosen ?? (countries.some(c => c.code === visitor.country) ? visitor.country : undefined) ?? "LB";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (mode === "signup") {
        const { error: err } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/onboarding`,
            data: { full_name: name, country, country_confirmed: true },
          },
        });
        if (err) throw err;
        void navigate({ to: "/onboarding", search });
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
        void navigate({ to: "/onboarding", search });
      }
    } catch (err) {
      setError(friendlyError(err, t));
    } finally {
      setShowPassword(false);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <Logo />
          <LanguageSwitcher />
        </div>
      </header>

      <main className="mx-auto flex max-w-md flex-col gap-6 px-4 py-12">
        <div>
          <span className="inline-block rounded-full bg-secondary px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-primary">
            {mode === "signin" ? t("auth.sign_in") : t("auth.sign_up")}
          </span>
          <h1 className="mt-4 font-display text-4xl font-extrabold tracking-tighter">{t("auth.welcome")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{t("auth.welcome_sub")}</p>
        </div>

        <form onSubmit={submit} className="rounded-2xl border border-border bg-card p-6 space-y-4">
          {mode === "signup" && <CountryPicker countries={countries} value={country} onChange={setCountry} locationKey="signup" />}
          {mode === "signup" && (
            <Field label={t("auth.full_name")}>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 font-sans text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </Field>
          )}
          <Field label={t("auth.email")}>
            <input
              required
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 font-sans text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </Field>
          <Field label={t("auth.password")}>
            <div className="relative">
              <input
                required
                type={showPassword ? "text" : "password"}
                minLength={6}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-border bg-background py-2 ps-3 pe-12 font-sans text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? t("auth.hide_password") : t("auth.show_password")}
                aria-pressed={showPassword}
                title={showPassword ? t("auth.hide_password") : t("auth.show_password")}
                className="absolute inset-y-0 end-0 flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground hover:text-foreground focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
              >
                {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>
          </Field>

          {error && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 font-mono text-xs text-destructive">
              {error}
            </div>
          )}

          <Button type="submit"
            disabled={loading || (mode === "signup" && countries.length === 0)}
            className="w-full rounded-2xl bg-primary py-3 font-display font-extrabold uppercase text-primary-foreground disabled:opacity-50 hover:bg-primary/90 transition-colors"
          >
            {loading ? t("common.loading") : mode === "signin" ? t("auth.sign_in") : t("auth.sign_up")}
          </Button>
        </form>

        {mode === "signup" && (
          <p className="text-center text-[11px] text-muted-foreground">
            {t("legal.signup_note")} <Link to="/legal" className="underline text-primary">{t("legal.link")}</Link>
          </p>
        )}

        <div className="text-center text-sm">
          {mode === "signin" ? (
            <>
              <span className="text-muted-foreground">{t("auth.no_account")} </span>
              <button onClick={() => setMode("signup")} className="font-bold underline text-primary">
                {t("auth.sign_up")}
              </button>
            </>
          ) : (
            <>
              <span className="text-muted-foreground">{t("auth.have_account")} </span>
              <button onClick={() => setMode("signin")} className="font-bold underline text-primary">
                {t("auth.sign_in")}
              </button>
            </>
          )}
        </div>

        {mode === "signup" && <Link to="/become-host" className="text-center text-sm font-semibold text-primary underline">{t("host_lead.title")}</Link>}

        <Link to="/" className="text-center font-mono text-[11px] uppercase tracking-widest text-muted-foreground underline">
          ← {t("common.back")}
        </Link>
      </main>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
