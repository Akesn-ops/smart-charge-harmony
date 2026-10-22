import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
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

const isRateLimit = (err: unknown) => {
  const e = err as { status?: number; code?: string; message?: string } | null;
  return e?.status === 429 || /rate.?limit|too many|for security purposes/i.test(`${e?.code ?? ""} ${e?.message ?? ""}`);
};
const isUnconfirmed = (err: unknown) => {
  const e = err as { code?: string; message?: string } | null;
  return e?.code === "email_not_confirmed" || /email not confirmed/i.test(e?.message ?? "");
};
const RESEND_SECONDS = 60;

function AuthPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const search = Route.useSearch();
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  // What the visitor must do next: confirm a new account, or sign in to an address that already has one.
  const [notice, setNotice] = useState<"check_email" | "exists" | "reset_sent" | null>(null);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [wait, setWait] = useState(0);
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

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((n) => n - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const switchMode = (next: "signin" | "signup" | "forgot") => {
    setMode(next);
    setNotice(null);
    setUnconfirmed(false);
    setError(null);
    setPassword("");
    setShowPassword(false);
  };

  const showError = (err: unknown) => setError(isRateLimit(err) ? t("auth.wait_minute") : friendlyError(err, t));

  const resend = async () => {
    if (wait > 0 || loading) return;
    setLoading(true);
    setError(null);
    try {
      const { error: err } = await supabase.auth.resend({
        type: "signup",
        email,
        options: { emailRedirectTo: `${window.location.origin}/onboarding` },
      });
      if (err) throw err;
      setWait(RESEND_SECONDS);
    } catch (err) {
      showError(err);
    } finally {
      setLoading(false);
    }
  };

  const sendReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const { error: err } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
      // Never reveal whether the address has an account; only a rate limit or network failure is shown.
      if (err && (isRateLimit(err) || !(err as { status?: number }).status || (err as { status?: number }).status! >= 500)) throw err;
      setNotice("reset_sent");
    } catch (err) {
      showError(err);
    } finally {
      setLoading(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    setUnconfirmed(false);
    try {
      if (mode === "signup") {
        const { data, error: err } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/onboarding`,
            data: { full_name: name, country, country_confirmed: true },
          },
        });
        if (err) throw err;
        if (data.user && (data.user.identities?.length ?? 1) === 0) {
          // The address already has an account; the server returns no identities instead of an error.
          setNotice("exists");
        } else if (!data.session) {
          setNotice("check_email");
          setWait(RESEND_SECONDS);
        } else {
          void navigate({ to: "/onboarding", search });
        }
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
        void navigate({ to: "/onboarding", search });
      }
    } catch (err) {
      if (mode === "signin" && isUnconfirmed(err)) setUnconfirmed(true);
      else showError(err);
      setPassword("");
    } finally {
      setShowPassword(false);
      setLoading(false);
    }
  };

  const resendLabel = wait > 0 ? t("auth.resend_in", { seconds: wait }) : t("auth.resend");

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <Logo />
          <LanguageSwitcher />
        </div>
      </header>

      <main className="friendly-form mx-auto flex max-w-md flex-col gap-6 px-4 py-8 sm:py-12">
        <div>
          <span className="inline-block rounded-full bg-secondary px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-primary">
            {mode === "signup" ? t("auth.sign_up") : t("auth.sign_in")}
          </span>
          <h1 className="mt-4 font-display text-4xl font-extrabold tracking-tighter">{t("auth.welcome")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{t("auth.welcome_sub")}</p>
        </div>

        {notice === "check_email" && (
          <section className="rounded-2xl border border-border bg-card p-6 space-y-4" aria-live="polite">
            <h2 className="font-display text-2xl font-extrabold tracking-tight">{t("auth.check_email_title")}</h2>
            <p className="text-sm text-muted-foreground">{t("auth.check_email_sent", { email })}</p>
            <p className="text-sm">{t("auth.check_email_steps")}</p>
            {error && <div role="alert" className="form-error">{error}</div>}
            <Button type="button" disabled={wait > 0 || loading} onClick={() => void resend()} className="w-full rounded-2xl py-3 font-display font-extrabold uppercase">
              {resendLabel}
            </Button>
            <Button type="button" variant="outline" onClick={() => switchMode("signin")} className="w-full rounded-2xl py-3 font-display font-extrabold uppercase">
              {t("auth.confirmed_sign_in")}
            </Button>
            <button type="button" onClick={() => switchMode("signup")} className="block w-full text-center text-sm font-bold underline text-primary">
              {t("auth.different_email")}
            </button>
          </section>
        )}

        {notice === "exists" && (
          <section className="rounded-2xl border border-border bg-card p-6 space-y-4" role="alert">
            <h2 className="font-display text-2xl font-extrabold tracking-tight">{t("auth.exists_title")}</h2>
            <p className="text-sm text-muted-foreground">{t("auth.exists_body", { email })}</p>
            <Button type="button" onClick={() => switchMode("signin")} className="w-full rounded-2xl py-3 font-display font-extrabold uppercase">
              {t("auth.sign_in")}
            </Button>
            <Button type="button" variant="outline" onClick={() => switchMode("forgot")} className="w-full rounded-2xl py-3 font-display font-extrabold uppercase">
              {t("auth.forgot")}
            </Button>
            <button type="button" onClick={() => switchMode("signup")} className="block w-full text-center text-sm font-bold underline text-primary">
              {t("auth.different_email")}
            </button>
          </section>
        )}

        {mode === "forgot" && notice === "reset_sent" && (
          <section className="rounded-2xl border border-border bg-card p-6 space-y-4" aria-live="polite">
            <h2 className="font-display text-2xl font-extrabold tracking-tight">{t("auth.reset_sent_title")}</h2>
            <p className="text-sm text-muted-foreground">{t("auth.reset_sent_body")}</p>
            <Button type="button" onClick={() => switchMode("signin")} className="w-full rounded-2xl py-3 font-display font-extrabold uppercase">
              {t("auth.back_to_sign_in")}
            </Button>
          </section>
        )}

        {mode === "forgot" && !notice && (
          <form onSubmit={sendReset} className="rounded-2xl border border-border bg-card p-6 space-y-4">
            <h2 className="font-display text-2xl font-extrabold tracking-tight">{t("auth.forgot_title")}</h2>
            <p className="text-sm text-muted-foreground">{t("auth.forgot_body")}</p>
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
            {error && <div role="alert" className="form-error">{error}</div>}
            <Button type="submit" disabled={loading} className="w-full rounded-2xl bg-primary py-3 font-display font-extrabold uppercase text-primary-foreground disabled:opacity-50 hover:bg-primary/90 transition-colors">
              {loading ? t("common.loading") : t("auth.send_reset")}
            </Button>
            <button type="button" onClick={() => switchMode("signin")} className="block w-full text-center text-sm font-bold underline text-primary">
              {t("auth.back_to_sign_in")}
            </button>
          </form>
        )}

        {(mode === "signin" || mode === "signup") && !notice && (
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
              onChange={(e) => { setEmail(e.target.value); setPassword(""); setUnconfirmed(false); }}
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

          {mode === "signin" && (
            <button type="button" onClick={() => switchMode("forgot")} className="text-sm font-bold underline text-primary">
              {t("auth.forgot")}
            </button>
          )}

          {error && (
            <div role="alert" className="form-error">
              {error}
            </div>
          )}

          {unconfirmed && (
            <div role="alert" className="form-error space-y-2">
              <p>{t("auth.unconfirmed")}</p>
              <Button type="button" variant="outline" disabled={wait > 0 || loading} onClick={() => void resend()} className="w-full rounded-2xl">
                {wait > 0 ? t("auth.resend_in", { seconds: wait }) : t("auth.resend_confirmation")}
              </Button>
            </div>
          )}

          <Button type="submit"
            disabled={loading || (mode === "signup" && countries.length === 0)}
            className="w-full rounded-2xl bg-primary py-3 font-display font-extrabold uppercase text-primary-foreground disabled:opacity-50 hover:bg-primary/90 transition-colors"
          >
            {loading ? t("common.loading") : mode === "signin" ? t("auth.sign_in") : t("auth.sign_up")}
          </Button>
        </form>
        )}

        {mode === "signup" && !notice && (
          <p className="text-center text-[11px] text-muted-foreground">
            {t("legal.signup_note")} <Link to="/legal" className="underline text-primary">{t("legal.link")}</Link>
          </p>
        )}

        {(mode === "signin" || mode === "signup") && !notice && (
        <div className="text-center text-sm">
          {mode === "signin" ? (
            <>
              <span className="text-muted-foreground">{t("auth.no_account")} </span>
              <button type="button" onClick={() => switchMode("signup")} className="font-bold underline text-primary">
                {t("auth.sign_up")}
              </button>
            </>
          ) : (
            <>
              <span className="text-muted-foreground">{t("auth.have_account")} </span>
              <button type="button" onClick={() => switchMode("signin")} className="font-bold underline text-primary">
                {t("auth.sign_in")}
              </button>
            </>
          )}
        </div>
        )}

        {mode === "signup" && !notice && <Link to="/become-host" className="text-center text-sm font-semibold text-primary underline">{t("host_lead.title")}</Link>}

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
