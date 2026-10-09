import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { LocateFixed } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CountryRecord } from "@/lib/country-schema";

export function CountryPicker({ countries, value, onChange, locationKey }: { countries: CountryRecord[]; value: string; onChange: (code: string) => void; locationKey: string }) {
  const { i18n } = useTranslation();
  const lang = i18n.language.startsWith("ar") ? "ar" : i18n.language.startsWith("fr") ? "fr" : "en";
  const copy = lang === "ar" ? { title: "اختر بلدك", location: "اقتراح بلد باستخدام موقعي", privacy: "نستخدم موقعك مرة واحدة لاقتراح البلد فقط، ولا نحفظه.", closed: "هذا البلد غير متاح بعد.", notify: "أخبرني عند الإطلاق", unavailable: "تعذّر تحديد البلد. اختره من القائمة." } : lang === "fr" ? { title: "Choisissez votre pays", location: "Suggérer un pays avec ma position", privacy: "Votre position sert une seule fois à suggérer le pays. Elle n’est pas enregistrée.", closed: "Ce pays n’est pas encore ouvert.", notify: "Me prévenir à l’ouverture", unavailable: "Pays non déterminé. Choisissez dans la liste." } : { title: "Choose your country", location: "Suggest a country using my location", privacy: "Your location is used once to suggest a country. It is never saved.", closed: "This country is not open yet.", notify: "Tell me when it opens", unavailable: "Country not determined. Please choose from the list." };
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
      const match = countries.find(c => { const [west, south, east, north] = c.search_bbox; return lat >= south && lat <= north && lng >= west && lng <= east; });
      if (match) onChange(match.code); else setFailed(true);
    }, () => setFailed(true), { maximumAge: 0, timeout: 10000, enableHighAccuracy: false });
  };
  const selected = countries.find(c => c.code === value);
  return <section className="space-y-3">
    <label className="block text-sm font-semibold">{copy.title}<select aria-label={copy.title} value={value} onChange={e => onChange(e.target.value)} className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-3 text-foreground">{countries.map(c => <option key={c.code} value={c.code}>{c.names[lang] ?? c.names.en}</option>)}</select></label>
    <p className="text-sm text-muted-foreground">{copy.privacy}</p>
    <Button type="button" variant="outline" disabled={used} onClick={locate} className="h-auto min-h-11 w-full whitespace-normal"><LocateFixed />{copy.location}</Button>
    {failed && <p role="status" className="text-sm text-muted-foreground">{copy.unavailable}</p>}
    {selected && !selected.is_open && <div className="space-y-2 border-t border-border pt-3"><p role="status" className="text-sm font-semibold">{copy.closed}</p><Button asChild variant="outline"><Link to="/support" search={{ country: value, category: "other" }}>{copy.notify}</Link></Button></div>}
  </section>;
}