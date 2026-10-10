import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { MapPin, Search, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { searchPlaces } from "@/lib/places.functions";
import { matchSearch, prepareSearch, mapboxSearchText } from "@/lib/search-normalizer";
import type { Place } from "@/lib/trip";
import { useCountry } from "./CountryProvider";

type SearchCharger = { id: string; name: string; address: string; city: string | null; country: string; latitude: number; longitude: number; is_available: boolean };
type Result = { id: string; name: string; detail: string; latitude: number; longitude: number; chargerId?: string; alias?: string; unavailable?: boolean };

export function MapSearch({ chargers, onSelect, children }: { chargers: SearchCharger[]; onSelect: (result: Result) => void; children?: React.ReactNode }) {
  const { t, i18n } = useTranslation();
  const { settings } = useCountry();
  const lang = i18n.language.startsWith("fr") ? "fr" : i18n.language.startsWith("en") ? "en" : "ar";
  const copy = lang === "ar" ? { search: "ابحث عن مدينة أو شارع أو محطة شحن", matched: "مطابقة", empty: "لا توجد نتائج", loading: "جارٍ البحث…", everywhere: "ابحث في كل البلدان التي نغطيها" } : lang === "fr" ? { search: "Ville, rue ou borne de recharge", matched: "Correspondance", empty: "Aucun résultat", loading: "Recherche…", everywhere: "Rechercher dans tous les pays couverts" } : { search: "Search towns, streets or chargers", matched: "Matched", empty: "No results", loading: "Searching…", everywhere: "Search all countries we cover" };
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [places, setPlaces] = useState<Place[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [retry, setRetry] = useState(0);
  // The user's country comes first; they can widen the search to every covered country.
  const [everywhere, setEverywhere] = useState(false);
  const search = useServerFn(searchPlaces);
  const request = useRef(0);
  const id = useId();
  const prepared = useMemo(() => prepareSearch(text), [text]);
  const providerQuery = mapboxSearchText(text);
  const local = useMemo(() => chargers.filter((c) => everywhere || c.country === settings?.code).flatMap((c) => {
    const match = matchSearch(text, [c.name, c.address, c.city]);
    return match ? [{ ...c, score: match.score, alias: match.alias }] : [];
  }).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)).slice(0, 6), [chargers, text, settings?.code, everywhere]);

  useEffect(() => {
    const current = ++request.current;
    setPlaces([]);
    setActive(-1);
    if (providerQuery.length < 2) { setStatus("idle"); return; }
    setStatus("loading");
    const timer = setTimeout(async () => {
      try {
        const result = await search({ data: { q: providerQuery, lang, scope: everywhere ? "all" : "home" } });
        if (request.current !== current) return;
        setPlaces(result);
        setStatus("idle");
      } catch {
        if (request.current === current) setStatus("error");
      }
    }, 300);
    return () => { clearTimeout(timer); request.current++; };
  }, [providerQuery, lang, search, retry, everywhere]);

  const results: Result[] = [
    ...local.map((c) => ({ id: `charger-${c.id}`, chargerId: c.id, name: c.name, detail: c.address || c.city || "", latitude: Number(c.latitude), longitude: Number(c.longitude), alias: c.alias, unavailable: !c.is_available })),
    ...places.map((p) => ({ ...p, alias: prepared.alias })),
  ];
  const visible = open && prepared.query.length > 0;
  const pick = (result: Result) => { onSelect(result); setText(result.name); setOpen(false); setActive(-1); };
  return <div className="relative">
    <div className="explore-floating flex min-h-12 items-center gap-2 rounded-lg border border-border bg-card px-3">
      <Search className="size-5 shrink-0 text-muted-foreground" />
      <input type="search" role="combobox" aria-label={copy.search} aria-autocomplete="list" aria-expanded={visible} aria-controls={`${id}-list`} aria-activedescendant={visible && active >= 0 ? `${id}-${active}` : undefined} placeholder={copy.search} value={text}
        onChange={(e) => { setText(e.target.value); setOpen(true); setEverywhere(false); }} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if ((e.key === "ArrowDown" || e.key === "ArrowUp") && results.length) { e.preventDefault(); setOpen(true); setActive((a) => e.key === "ArrowDown" ? (a + 1) % results.length : (a <= 0 ? results.length - 1 : a - 1)); }
          else if (e.key === "Enter" && visible) { e.preventDefault(); const result = results[active >= 0 ? active : 0]; if (result) pick(result); }
          else if (e.key === "Escape") setOpen(false);
        }} className="min-w-0 flex-1 bg-transparent py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none" />
      {children}
    </div>
    {visible && <ul id={`${id}-list`} role="listbox" className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg">
      {results.map((result, index) => <li key={result.id}><Button id={`${id}-${index}`} role="option" aria-selected={active === index} variant="ghost" onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setActive(index)} onClick={() => pick(result)} className={`h-auto min-h-12 w-full justify-start gap-2 whitespace-normal text-start ${active === index ? "bg-muted" : ""}`}>
        {result.chargerId ? <Zap className="size-4 shrink-0 text-primary" /> : <MapPin className="size-4 shrink-0 text-primary" />}
        <span className="min-w-0"><span className={`block text-sm font-semibold ${result.unavailable ? "line-through" : ""}`}>{result.name}</span><span className="block text-xs text-muted-foreground">{result.detail}</span>{result.alias && <span className="block text-xs text-muted-foreground">{copy.matched} “{result.alias}”</span>}</span>
      </Button></li>)}
      {status === "loading" && <li className="p-3 text-sm text-muted-foreground" role="status">{copy.loading}</li>}
      {status === "error" && <li className="p-3 text-sm text-destructive" role="alert">{t("trip.search_failed")} <Button variant="ghost" size="sm" onMouseDown={(e) => e.preventDefault()} onClick={() => setRetry((value) => value + 1)}>{t("common.retry")}</Button></li>}
      {!results.length && status === "idle" && <li className="p-3 text-sm text-muted-foreground">{copy.empty}</li>}
      {!everywhere && status !== "loading" && <li><Button variant="ghost" onMouseDown={(e) => e.preventDefault()} onClick={() => setEverywhere(true)} className="h-auto min-h-11 w-full justify-start whitespace-normal text-start text-sm text-primary"><Search className="size-4 shrink-0" />{copy.everywhere}</Button></li>}
    </ul>}
  </div>;
}