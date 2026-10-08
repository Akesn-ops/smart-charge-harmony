import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";

export type ThemePreference = "automatic" | "light" | "dark";
const ThemeContext = createContext<{ preference: ThemePreference; setPreference: (value: ThemePreference) => void }>({ preference: "automatic", setPreference: () => {} });

/** Device-local appearance preference, isolated by authenticated user ID. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [preference, updatePreference] = useState<ThemePreference>("automatic");
  useEffect(() => {
    let active = true;
    const load = (id: string | null) => {
      if (!active) return;
      setUserId(id);
      let saved: string | null = null;
      try { saved = localStorage.getItem(`chargelink:theme:${id ?? "visitor"}`); } catch { /* storage may be blocked */ }
      updatePreference(saved === "light" || saved === "dark" ? saved : "automatic");
    };
    void supabase.auth.getSession().then(({ data }) => load(data.session?.user.id ?? null));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => load(session?.user.id ?? null));
    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = preference === "dark" || (preference === "automatic" && media.matches);
      document.documentElement.classList.toggle("dark", dark);
      document.documentElement.classList.toggle("light", !dark);
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [preference]);
  const setPreference = (value: ThemePreference) => {
    updatePreference(value);
    try { localStorage.setItem(`chargelink:theme:${userId ?? "visitor"}`, value); } catch { /* preference still applies for this visit */ }
  };
  return <ThemeContext.Provider value={{ preference, setPreference }}>{children}</ThemeContext.Provider>;
}

export function useThemePreference() { return useContext(ThemeContext); }