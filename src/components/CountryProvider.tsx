import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRouterState } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { getCountries, getAccountCountries } from "@/lib/countries.functions";
import { getProfile, confirmCountry } from "@/lib/profiles.functions";
import { installCountryCatalog, countrySettings, type CountrySettings } from "@/lib/country";
import type { CountryRecord } from "@/lib/country-schema";
import { SUPPORTED_LANGS, applyLanguage } from "@/i18n";
import { CountryPicker } from "./CountryPicker";
import { Logo } from "./Logo";
import { Button } from "./ui/button";

const CountryContext = createContext<{ countries: CountryRecord[]; settings?: CountrySettings; userId: string | null }>({ countries: [], userId: null });
export const useCountry = () => useContext(CountryContext);

export function CountryProvider({ children, userId, identityReady }: { children: ReactNode; userId: string | null; identityReady: boolean }) {
  const catalogFn = useServerFn(getCountries);
  const accountCatalogFn = useServerFn(getAccountCountries);
  const profileFn = useServerFn(getProfile);
  const confirmFn = useServerFn(confirmCountry);
  const qc = useQueryClient();
  const { i18n } = useTranslation();
  const path = useRouterState({ select: state => state.location.pathname });
  const protectedPage = path === "/onboarding" || /^\/(app|host|admin)(\/|$)/.test(path);
  const catalog = useQuery({ queryKey: ["countries", userId], queryFn: () => userId ? accountCatalogFn() : catalogFn(), enabled: identityReady, staleTime: 60000, refetchInterval: userId ? 60000 : false });
  const profile = useQuery({ queryKey: ["account-country", userId], queryFn: () => profileFn(), enabled: !!userId && identityReady });
  const code = profile.data?.country ?? "LB";
  const row = catalog.data?.find(c => c.code === code);
  const settings = row ? countrySettings(row) : undefined;
  const [readyCode, setReadyCode] = useState("");
  const [selected, setSelected] = useState("LB");
  useEffect(() => { if (profile.data?.country) setSelected(profile.data.country); }, [profile.data?.country, userId]);
  useEffect(() => {
    if (!catalog.data || (userId && !profile.data)) return;
    installCountryCatalog(catalog.data, code); setReadyCode(`${userId}:${code}`);
    if (!userId || !row || path === "/") return;
    const preferred = profile.data?.preferred_language;
    const language = preferred && row.languages.includes(preferred as "ar" | "en" | "fr" | "es") && SUPPORTED_LANGS.some(l => l === preferred) ? preferred : SUPPORTED_LANGS.find(l => l === row.default_language) ?? "en";
    applyLanguage(language);
  }, [catalog.data, code, row, userId, profile.data, path]);
  const confirm = useMutation({ mutationFn: () => confirmFn({ data: { country: selected } }), onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["account-country"] }); await qc.invalidateQueries({ queryKey: ["profile"] }); } });
  const ar = i18n.language.startsWith("ar"), fr = i18n.language.startsWith("fr");
  const loading = !identityReady || !catalog.data || !profile.data || readyCode !== `${userId}:${code}`;
  let content = children;
  if (protectedPage && userId) {
    if (catalog.error || profile.error) content = <main className="mx-auto max-w-md space-y-4 p-6"><p role="alert">{ar ? "تعذّر تحميل إعدادات البلد" : fr ? "Paramètres du pays indisponibles" : "Country settings unavailable"}</p><Button onClick={() => { void catalog.refetch(); void profile.refetch(); }}>{ar ? "إعادة المحاولة" : fr ? "Réessayer" : "Retry"}</Button></main>;
    else if (loading) content = <main className="p-8 text-center text-muted-foreground" role="status">{ar ? "جارٍ التحميل…" : fr ? "Chargement…" : "Loading…"}</main>;
    else if (!profile.data?.country_confirmed_at || !settings?.isOpen) content = <main className="mx-auto min-h-screen max-w-md space-y-6 px-4 py-10"><Logo /><CountryPicker countries={catalog.data ?? []} value={selected} onChange={setSelected} locationKey={userId} /><Button className="min-h-11 w-full" disabled={confirm.isPending} onClick={() => confirm.mutate()}>{ar ? "تأكيد البلد" : fr ? "Confirmer le pays" : "Confirm country"}</Button>{confirm.error && <p role="alert" className="text-sm text-destructive">{confirm.error.message}</p>}</main>;
  }
  return <CountryContext.Provider value={{ countries: catalog.data ?? [], settings, userId }}>{content}</CountryContext.Provider>;
}