import { useTranslation } from "react-i18next";
import { applyLanguage } from "@/i18n";
import { APP_LANGUAGES, type AppLang } from "@/lib/languages";
import { useCountry } from "./CountryProvider";
import { useServerFn } from "@tanstack/react-start";
import { updateProfile } from "@/lib/profiles.functions";
import { Button } from "./ui/button";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { friendlyError } from "@/lib/errors";

const LANGS = [
  { code: "ar", label: "AR" },
  { code: "en", label: "EN" },
  { code: "fr", label: "FR" },
  { code: "es", label: "ES" },
] as const;

export function LanguageSwitcher({ dark = false }: { dark?: boolean }) {
  const { t, i18n } = useTranslation();
  const { settings, userId, countries, visitor } = useCountry();
  const visitorCountry = countries.find(c => c.code === visitor.country);
  const update = useServerFn(updateProfile);
  const qc = useQueryClient();
  const allowed = userId && settings ? settings.languages : visitorCountry?.languages;
  const filtered = allowed ? LANGS.filter(l => allowed.includes(l.code)) : [];
  const offered = filtered.length ? filtered : LANGS;
  const [current, setCurrent] = useState(i18n.language);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setCurrent(i18n.language);
  }, [i18n.language]);

  const change = async (code: string) => {
    applyLanguage(code);
    setCurrent(code);
    if (userId && APP_LANGUAGES.some(l => l === code)) {
      try { await update({ data: { preferred_language: code as AppLang } }); await qc.invalidateQueries({ queryKey: ["account-country"] }); }
      catch (error) { toast.error(error instanceof Error && !/failed to fetch/i.test(error.message) ? t("errors.language_save") : friendlyError(error, t)); }
    }
  };

  // Avoid hydration mismatch: render default state on server, sync after mount.
  const activeCode = mounted ? current : "ar";

  return (
    <div className={`inline-flex gap-0.5 rounded-2xl border border-primary/30 p-0.5 font-mono text-[11px] font-bold uppercase tracking-tight ${dark ? "text-background" : "text-foreground"}`}>
      {offered.map((l) => (
        <Button variant="ghost" size="sm"
          key={l.code}
          onClick={() => change(l.code)}
          className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl px-2 py-1 transition-colors ${activeCode.startsWith(l.code) ? "bg-primary text-primary-foreground" : "hover:bg-primary/10"}`}
        >
          {l.label}
        </Button>
      ))}
    </div>
  );
}
