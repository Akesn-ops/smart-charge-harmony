import { useEffect, useRef, useState } from "react";
import { serviceLang } from "@/lib/languages";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { LocateFixed } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CountryRecord } from "@/lib/country-schema";
import { countryAtLocation } from "@/lib/location-country";

export function CountryPicker({ countries, value, onChange, locationKey }: { countries: CountryRecord[]; value: string; onChange: (code: string) => void; locationKey: string }) {
  const { t, i18n } = useTranslation();
  const lang = serviceLang(i18n.language);
  const copy = { title: t("country_gate.title"), location: t("country_gate.location"), privacy: t("country_gate.privacy"), closed: t("country_gate.closed"), notify: t("country_gate.notify"), unavailable: t("country_gate.unavailable") };
  const attempted = useRef(false);
  const [used, setUsed] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => { try { setUsed(sessionStorage.getItem(`country-location:${locationKey}`) === "asked"); } catch { /* optional marker */ } }, [locationKey]);
  const locate = () => {
    if (attempted.current || used) return;
    attempted.current = true; setUsed(true);
    try { sessionStorage.setItem(`country-location:${locationKey}`, "asked"); } catch { /* no coordinates stored */ }
    if (!navigator.geolocation) { setFailed(true); return; }
    navigator.geolocation.getCurrentPosition(position => {
      const { latitude: lat, longitude: lng } = position.coords;
      const match = countries.find(c => c.code === countryAtLocation(lat, lng));
      if (match) onChange(match.code); else setFailed(true);
    }, () => setFailed(true), { maximumAge: 0, timeout: 10000, enableHighAccuracy: false });
  };
  const selected = countries.find(c => c.code === value);
  return <section className="friendly-form space-y-3">
    <label className="block text-sm font-semibold">{copy.title}<select aria-label={copy.title} value={value} onChange={e => onChange(e.target.value)} className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-3 text-foreground">{countries.map(c => <option key={c.code} value={c.code}>{c.names[lang] ?? c.names.en}</option>)}</select></label>
    <p className="text-sm text-muted-foreground">{copy.privacy}</p>
    <Button type="button" variant="outline" disabled={used} onClick={locate} className="h-auto min-h-11 w-full whitespace-normal"><LocateFixed />{copy.location}</Button>
    {failed && <p role="status" className="text-sm text-muted-foreground">{copy.unavailable}</p>}
    {selected && !selected.is_open && <div className="space-y-2 border-t border-border pt-3"><p role="status" className="text-sm font-semibold">{copy.closed}</p><Button asChild variant="outline"><Link to="/become-host" search={{ country: value }}>{t("host_lead.title")}</Link></Button><Button asChild variant="outline"><Link to="/support" search={{ country: value, category: "other" }}>{copy.notify}</Link></Button></div>}
  </section>;
}