import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { usePageTranslation } from "@/i18n/page";
import { applyPageLanguage } from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/Logo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Mail } from "lucide-react";
import { supportEmailUrl } from "@/lib/support";
import { WhatsAppHelp } from "@/components/Support";
import { SupportAssistant } from "@/components/SupportAssistant";
import { createPublicSupportRequest, createSupportRequest, SUPPORT_CATEGORIES } from "@/lib/support.functions";
import { SOLUTION_LINES, type SolutionLine } from "@/lib/solutions";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/lib/brand";
import { parsePageLang, shareMeta, type PageLang } from "@/lib/share-meta";
import { friendlyError } from "@/lib/errors";
import { useCountry } from "@/components/CountryProvider";

type Search = { mode?: "host"; lang?: PageLang; session?: string; charger?: string; category?: string; solution?: SolutionLine; country?: string };
const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v) ? v : undefined);

export const Route = createFileRoute("/support")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    mode: s.mode === "host" ? "host" : undefined,
    lang: parsePageLang(s.lang),
    session: uuid(s.session),
    charger: uuid(s.charger),
    category: typeof s.category === "string" ? s.category : undefined,
    solution: SOLUTION_LINES.find(line => line === s.solution),
    country: typeof s.country === "string" && /^[A-Z]{2}$/.test(s.country) ? s.country : undefined,
  }),
  head: ({ match }) => shareMeta({
    lang: match.search.lang,
    title: `Contact support | ${APP_NAME}`,
    description: `Send the ${APP_NAME} team a message about a charging session, a payment, becoming a host or your account.`,
    path: "/support",
  }),
  component: SupportPage,
});

function SupportPage() {
  const search = Route.useSearch();
  const { t, i18n } = usePageTranslation(search.lang);
  const { countries, settings } = useCountry();
  useEffect(() => { if (search.lang) applyPageLanguage(search.lang); }, [search.lang]);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
  }, []);
  const initialCat = (SUPPORT_CATEGORIES as readonly string[]).includes(search.category ?? "")
    ? (search.category as (typeof SUPPORT_CATEGORIES)[number])
    : search.session ? "payment" : search.charger ? "charging" : "other";
  const [category, setCategory] = useState<(typeof SUPPORT_CATEGORIES)[number]>(initialCat);
  const [solution, setSolution] = useState<SolutionLine | "">(search.solution ?? "");
  const [message, setMessage] = useState("");
  const edited = useRef(false);
  // "Tell me when it opens": written once the page language is applied and the country list is loaded,
  // with the country's name in that language; never over text the visitor has typed.
  useEffect(() => {
    if (!search.country || edited.current) return;
    const language = search.lang ?? i18n.language;
    if (i18n.language !== language) return;
    const place = countries.find(c => c.code === search.country);
    if (!place) return;
    setMessage(t("contact.notify_prefill", { country: place.names[language] ?? place.names["en"] ?? place.code }));
  }, [search.country, search.lang, countries, i18n.language, t]);
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const authFn = useServerFn(createSupportRequest);
  const pubFn = useServerFn(createPublicSupportRequest);
  const send = useMutation({
    mutationFn: async () => {
      if (signedIn) {
        await authFn({ data: { category, solution_line: category === "solutions" && solution ? solution : undefined, message, session_id: search.session, charger_id: search.charger } });
      } else {
        await pubFn({ data: { category, solution_line: category === "solutions" && solution ? solution : undefined, message, email, charger_id: search.charger, website: website || undefined } });
      }
    },
  });
  const errKey = (send.error as Error | null)?.message;
  const errText = errKey?.startsWith("rate_limited") ? t(`contact.${errKey}`) : send.error ? friendlyError(send.error, t) : undefined;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Logo />
          <div className="flex items-center gap-3">
            {signedIn && <Link to={search.mode === "host" ? "/host/support" : "/app/support"} className="font-mono text-[10px] font-bold uppercase text-primary underline">{t("contact.my_requests")}</Link>}
            <LanguageSwitcher />
          </div>
        </div>
      </header>
      <main className="friendly-form mx-auto max-w-xl px-4 py-8 sm:py-10">
        <h1 className="font-display text-3xl font-extrabold">{t("contact.title")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("contact.subtitle")}</p>

        {send.isSuccess ? (
          <div className="mt-6 rounded-2xl border border-primary/40 bg-primary/10 p-5">
            <p className="font-semibold">{t("contact.sent_title")}</p>
            <p className="mt-1 text-sm text-muted-foreground">{signedIn ? t("contact.sent_body_signed") : t("contact.sent_body_anon")}</p>
            {signedIn && <Link to={search.mode === "host" ? "/host/support" : "/app/support"} className="mt-3 inline-block text-sm font-semibold text-primary underline">{t("contact.my_requests")}</Link>}
          </div>
        ) : (
          <form
            className="mt-6 space-y-4 rounded-2xl border border-border bg-card p-5"
            onSubmit={(e) => {
              e.preventDefault();
              send.mutate();
            }}
          >
            {(search.session || search.charger) && (
              <p className="rounded-xl border border-border bg-surface p-3 text-xs text-muted-foreground">
                {search.session && signedIn ? t("contact.attached_session") : search.charger ? t("contact.attached_charger") : t("contact.session_needs_login")}
              </p>
            )}
            <label className="block">
              <span className="font-mono text-[10px] font-bold uppercase text-muted-foreground">{t("contact.category")}</span>
              <select value={category} onChange={(e) => setCategory(e.target.value as typeof category)} className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm">
                {SUPPORT_CATEGORIES.map((c) => <option key={c} value={c}>{t(`contact.cat_${c}`)}</option>)}
              </select>
            </label>
            {category === "solutions" && <label className="block">
              <span className="text-sm font-semibold">{t("solutions.line")}</span>
              <select required value={solution} onChange={e => setSolution(e.target.value as SolutionLine | "")} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm">
                <option value="">{t("solutions.choose_line")}</option>
                {SOLUTION_LINES.map(line => <option key={line} value={line}>{t(`solutions.${line}_title`)}</option>)}
              </select>
            </label>}
            {signedIn === false && (
              <label className="block">
                <span className="font-mono text-[10px] font-bold uppercase text-muted-foreground">{t("contact.email")}</span>
                <input type="email" required maxLength={255} dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm" />
                <span className="mt-1 block text-[11px] text-muted-foreground">{t("contact.email_hint")}</span>
              </label>
            )}
            <input tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} className="hidden" name="website" />
            <label className="block">
              <span className="font-mono text-[10px] font-bold uppercase text-muted-foreground">{t("contact.message")}</span>
              <textarea required minLength={5} maxLength={4000} rows={6} value={message} onChange={(e) => { edited.current = true; setMessage(e.target.value); }} className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm" />
            </label>
            {errText && <p role="alert" className="form-error">{errText}</p>}
            <Button type="submit" disabled={signedIn === null || send.isPending} className="h-auto w-full py-3 font-display font-extrabold uppercase">
              {send.isPending ? t("contact.sending") : t("contact.send")}
            </Button>
          </form>
        )}
        {signedIn ? <SupportAssistant /> : signedIn === false ? <p className="mt-6 rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground"><Link to="/auth" className="font-semibold text-primary underline">{t("assistant.sign_in")}</Link></p> : null}
        <section className="mt-6 flex flex-wrap items-center gap-3">
          <a href={supportEmailUrl()} className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-primary/40 px-4 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary/10"><Mail className="size-4" /> {t("support.email_us")}</a>
          {settings?.supportWhatsapp && <WhatsAppHelp />}
        </section>
      </main>
    </div>
  );
}
