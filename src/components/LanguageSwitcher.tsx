import { useTranslation } from "react-i18next";
import { applyLanguage } from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";

const LANGS = [
  { code: "es", label: "ES" },
  { code: "en", label: "EN" },
  { code: "ar", label: "AR" },
] as const;

export function LanguageSwitcher({ dark = false }: { dark?: boolean }) {
  const { i18n } = useTranslation();
  const [current, setCurrent] = useState(i18n.language);

  useEffect(() => {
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

  return (
    <div className={`inline-flex gap-1 font-mono text-[11px] font-bold uppercase tracking-tight ${dark ? "text-background" : "text-foreground"}`}>
      {LANGS.map((l) => (
        <button
          key={l.code}
          onClick={() => change(l.code)}
          className={`px-2 py-1 transition-colors ${current.startsWith(l.code) ? "bg-electric text-deep" : "hover:underline"}`}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}
