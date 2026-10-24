import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/Logo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/lib/brand";
import { friendlyError } from "@/lib/errors";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: `New password | ${APP_NAME}` },
      { name: "description", content: "Choose a new password for your Wasla account." },
      { property: "og:title", content: `New password | ${APP_NAME}` },
      { property: "og:description", content: "Choose a new password for your Wasla account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

const MIN_LENGTH = 6;

function ResetPasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  // "waiting" until the link's recovery session is read; "expired" if none arrives.
  const [phase, setPhase] = useState<"waiting" | "ready" | "expired" | "done">("waiting");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (active && event === "PASSWORD_RECOVERY" && session) setPhase("ready");
    });
    // An expired or used link comes back with an error in the address instead of a session.
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const query = new URLSearchParams(window.location.search);
    const linkFailed = hash.has("error") || hash.has("error_code") || query.has("error") || query.has("error_code");
    const timer = setTimeout(() => {
      if (!active) return;
      void supabase.auth.getSession().then(({ data }) => {
        if (!active) return;
        setPhase((p) => (p !== "waiting" ? p : data.session && !linkFailed ? "ready" : "expired"));
      });
    }, linkFailed ? 0 : 2500);
    return () => {
      active = false;
      clearTimeout(timer);
      sub.subscription.unsubscribe();
    };
  }, []);

  const valid = password.length >= MIN_LENGTH && password === confirm;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || loading) return;
    setLoading(true);
    setError(null);
    try {
      const { error: err } = await supabase.auth.updateUser({ password });
      if (err) throw err;
      setPhase("done");
      setTimeout(() => void navigate({ to: "/onboarding", search: {} }), 1800);
    } catch (err) {
      setError(friendlyError(err, t));
      setPassword("");
      setConfirm("");
    } finally {
      setShowPassword(false);
      setLoading(false);
    }
  };

  const eye = (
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
  );
  const inputClass = "w-full rounded-xl border border-border bg-background py-2 ps-3 pe-12 font-sans text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary";

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <Logo />
          <LanguageSwitcher />
        </div>
      </header>

      <main className="friendly-form mx-auto flex max-w-md flex-col gap-6 px-4 py-8 sm:py-12">
        <h1 className="font-display text-4xl font-extrabold tracking-tighter">{t("auth.reset_title")}</h1>

        {phase === "waiting" && <p className="text-sm text-muted-foreground" aria-live="polite">{t("common.loading")}</p>}

        {phase === "expired" && (
          <section className="rounded-2xl border border-border bg-card p-6 space-y-4" role="alert">
            <p className="text-sm">{t("auth.reset_expired")}</p>
            <Button asChild className="w-full rounded-2xl py-3 font-display font-extrabold uppercase">
              <Link to="/auth" search={{}}>{t("auth.reset_send_new")}</Link>
            </Button>
          </section>
        )}

        {phase === "done" && (
          <section className="rounded-2xl border border-border bg-card p-6 space-y-2" aria-live="polite">
            <h2 className="font-display text-2xl font-extrabold tracking-tight">{t("auth.reset_done")}</h2>
            <p className="text-sm text-muted-foreground">{t("auth.reset_done_sub")}</p>
          </section>
        )}

        {phase === "ready" && (
          <form onSubmit={submit} className="rounded-2xl border border-border bg-card p-6 space-y-4">
            <label className="block">
              <span className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{t("auth.new_password")}</span>
              <div className="relative">
                <input required type={showPassword ? "text" : "password"} minLength={MIN_LENGTH} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
                {eye}
              </div>
            </label>
            <label className="block">
              <span className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{t("auth.repeat_password")}</span>
              <input required type={showPassword ? "text" : "password"} minLength={MIN_LENGTH} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={inputClass} />
            </label>
            {confirm.length > 0 && password !== confirm && <p className="text-xs text-destructive" role="alert">{t("auth.passwords_differ")}</p>}
            {error && <div role="alert" className="form-error">{error}</div>}
            <Button type="submit" disabled={!valid || loading} className="w-full rounded-2xl bg-primary py-3 font-display font-extrabold uppercase text-primary-foreground disabled:opacity-50 hover:bg-primary/90 transition-colors">
              {loading ? t("common.loading") : t("auth.reset_save")}
            </Button>
          </form>
        )}
      </main>
    </div>
  );
}
