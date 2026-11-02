import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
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

  const social = async (provider: "google" | "apple") => {
    setError(null);
    setLoading(true);
    const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
    if (result.error) { showError(result.error); setLoading(false); return; }
    if (result.redirected) return;
    setLoading(false);
  };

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
      if (err && (isRateLimit(err) || !(err as { status?: number }).status || ((err as { status?: number }).status ?? 0) >= 500)) throw err;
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
          <h1 className="font-display text-3xl font-bold">{mode === "signup" ? t("auth.sign_up") : mode === "forgot" ? t("auth.forgot_title") : t("auth.sign_in")}</h1>
        </div>

        {notice === "check_email" && (
          <section className="rounded-2xl border border-border bg-card p-6 space-y-4" aria-live="polite">
            <h2 className="font-display text-2xl font-extrabold tracking-tight">{t("auth.check_email_title")}</h2>
            <p className="text-sm text-muted-foreground">{t("auth.check_email_sent", { email })}</p>
            <p className="text-sm">{t("auth.check_email_steps")}</p>
            {error && <div role="alert" className="form-error">{error}</div>}
            <Button type="button" disabled={wait > 0 || loading} onClick={() => void resend()} className="w-full rounded-2xl py-3 font-display font-extrabold">
              {resendLabel}
            </Button>
            <Button type="button" variant="outline" onClick={() => switchMode("signin")} className="w-full rounded-2xl py-3 font-display font-extrabold">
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
            <Button type="button" onClick={() => switchMode("signin")} className="w-full rounded-2xl py-3 font-display font-extrabold">
              {t("auth.sign_in")}
            </Button>
            <Button type="button" variant="outline" onClick={() => switchMode("forgot")} className="w-full rounded-2xl py-3 font-display font-extrabold">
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
            <Button type="button" onClick={() => switchMode("signin")} className="w-full rounded-2xl py-3 font-display font-extrabold">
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
            <Button type="submit" disabled={loading} className="w-full rounded-2xl bg-primary py-3 font-display font-extrabold text-primary-foreground disabled:opacity-50 hover:bg-primary/90 transition-colors">
              {loading ? t("common.loading") : t("auth.send_reset")}
            </Button>
            <button type="button" onClick={() => switchMode("signin")} className="block w-full text-center text-sm font-bold underline text-primary">
              {t("auth.back_to_sign_in")}
            </button>
          </form>
        )}

        {(mode === "signin" || mode === "signup") && !notice && (
        <form onSubmit={submit} className="rounded-2xl border border-border bg-card p-6 space-y-4">
          <div className="space-y-3">
            <Button type="button" variant="outline" disabled={loading} onClick={() => void social("google")} className="h-12 w-full rounded-2xl font-semibold">
              <svg aria-hidden viewBox="0 0 24 24" className="size-5"><path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3 .6 4.2 1.6l3.1-3.1A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z"/></svg>
              {t("auth.continue_google")}
            </Button>
            <Button type="button" variant="outline" disabled={loading} onClick={() => void social("apple")} className="h-12 w-full rounded-2xl font-semibold">
              <svg aria-hidden viewBox="0 0 24 24" className="size-5 fill-current"><path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.7-1-2.7-4.1zM13.9 4.9c.7-.9 1.2-2 1.1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3-1.5z"/></svg>
              {t("auth.continue_apple")}
            </Button>
            <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />{t("auth.or_email")}<span className="h-px flex-1 bg-border" /></div>
          </div>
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
            className="w-full rounded-2xl bg-primary py-3 font-display font-extrabold text-primary-foreground disabled:opacity-50 hover:bg-primary/90 transition-colors"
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

        <Link to="/" className="text-center font-sans text-[11px] text-muted-foreground underline">
          ← {t("common.back")}
        </Link>
      </main>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block font-sans text-[10px] font-bold text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
