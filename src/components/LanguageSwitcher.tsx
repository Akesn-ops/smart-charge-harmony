import { useTranslation } from "react-i18next";
import { applyLanguage } from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";

const LANGS = [
  { code: "ar", label: "AR" },
  { code: "en", label: "EN" },
  { code: "fr", label: "FR" },
] as const;

export function LanguageSwitcher({ dark = false }: { dark?: boolean }) {
  const { i18n } = useTranslation();
  const [current, setCurrent] = useState(i18n.language);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setCurrent(i18n.language);
  }, [i18n.language]);

  const change = async (code: string) => {
    applyLanguage(code);
    setCurrent(code);
    const { data } = await supabase.auth.getUser();
    if (data.user) {
      await supabase.from("profiles").update({ preferred_language: code }).eq("id", data.user.id);
    }
  };

  // Avoid hydration mismatch: render default state on server, sync after mount.
  const activeCode = mounted ? current : "ar";

  return (
    <div className={`inline-flex gap-0.5 rounded-2xl border border-primary/30 p-0.5 font-mono text-[11px] font-bold uppercase tracking-tight ${dark ? "text-background" : "text-foreground"}`}>
      {LANGS.map((l) => (
        <button
          key={l.code}
          onClick={() => change(l.code)}
          className={`rounded-xl px-2 py-1 transition-colors ${activeCode.startsWith(l.code) ? "bg-primary text-primary-foreground" : "hover:bg-primary/10"}`}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}
