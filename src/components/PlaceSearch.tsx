import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useServerFn } from "@tanstack/react-start";
import { Check, LocateFixed, MapPin, X } from "lucide-react";
import { reversePlace, searchPlaces } from "@/lib/places.functions";
import type { Place } from "@/lib/trip";
import { prepareSearch, mapboxSearchText } from "@/lib/search-normalizer";

export type PlaceSearchHandle = {
  /** Returns the chosen place, or picks the best match for the typed text. Null if nothing matches. */
  resolve: () => Promise<Place | null>;
  focus: () => void;
};

const PlaceSearch = forwardRef<
  PlaceSearchHandle,
  {
    label: string;
    placeholder: string;
    value: Place | null;
    onChange: (p: Place | null) => void;
    allowLocate?: boolean;
    near?: [number, number];
    error?: string;
  }
>(function PlaceSearch({ label, placeholder, value, onChange, allowLocate, near, error }, ref) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith("en") ? "en" : i18n.language?.startsWith("fr") ? "fr" : "ar";
  const [text, setText] = useState(value?.name ?? "");
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Place[]>([]);
  const [active, setActive] = useState(-1);
  const [status, setStatus] = useState<"idle" | "loading" | "empty" | "error">("idle");
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState(false);
  const search = useServerFn(searchPlaces);
  const reverse = useServerFn(reversePlace);
  const reqId = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  // Latest values for the imperative resolve(), which can run outside a render.
  const latest = useRef({ value, items, text });
  latest.current = { value, items, text };

  useEffect(() => {
    setText(value?.name ?? "");
  }, [value]);

  useEffect(() => {
    setActive(-1);
    const id = ++reqId.current;
    if (value && text === value.name) return;
    const q = mapboxSearchText(text);
    if (q.length < 2) {
      setItems([]);
      setStatus("idle");
      return;
    }
    setStatus("loading");
    const h = setTimeout(async () => {
      try {
        const res = await search({ data: { q, lang, near } });
        if (id !== reqId.current) return;
        setItems(res);
        setStatus(res.length ? "idle" : "empty");
      } catch {
        if (id === reqId.current) setStatus("error");
      }
    }, 300);
    return () => { clearTimeout(h); reqId.current++; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, lang]);

  const pick = (p: Place) => {
    onChange(p);
    setOpen(false);
    setActive(-1);
  };

  useImperativeHandle(ref, () => ({
    focus: () => inputRef.current?.focus(),
    resolve: async () => {
      const { value: v, items: list, text: typed } = latest.current;
      if (v) return v;
      if (list.length > 0) {
        const first = list[0];
        if (first) { pick(first); return first; }
      }
      const q = mapboxSearchText(typed);
      if (q.length < 2) return null;
      try {
        const res = await search({ data: { q, lang, near } });
        const first = res[0];
        if (!first) return null;
        pick(first);
        return first;
      } catch {
        return null;
      }
    },
  }));

  const locate = () => {
    setLocError(false);
    if (!("geolocation" in navigator)) {
      setLocError(true);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const p = await reverse({ data: { latitude, longitude, lang } });
          onChange(p ?? { id: "me", name: t("trip.use_location"), detail: "", latitude, longitude });
        } catch {
          setLocError(true);
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        setLocError(true);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const listOpen = open && !value && (items.length > 0 || status === "empty" || status === "error");

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" && items.length) {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (i + 1) % items.length);
    } else if (e.key === "ArrowUp" && items.length) {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (i <= 0 ? items.length - 1 : i - 1));
    } else if ((e.key === "Enter" || e.key === "Tab") && !value && items.length) {
      if (e.key === "Enter") e.preventDefault();
      const item = items[active >= 0 ? active : 0];
      if (item) pick(item);
    } else if (e.key === "Escape") {
      setOpen(false);
      setActive(-1);
    }
  };

  return (
    <div className="relative">
      <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{label}</span>
      <div className="relative mt-1">
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (value) onChange(null);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            const { value: v, items: list, text: typed } = latest.current;
            const first = list[0];
            if (!v && typed.trim() && first) pick(first);
            setTimeout(() => setOpen(false), 150);
          }}
          placeholder={placeholder}
          role="combobox"
          aria-expanded={listOpen}
          aria-activedescendant={active >= 0 ? `${label}-opt-${active}` : undefined}
          aria-invalid={!!error}
          aria-label={label}
          className={`w-full rounded-2xl border py-2 pe-14 ps-3 text-sm outline-none focus:border-primary ${
            error ? "border-destructive bg-surface" : value ? "border-primary/60 bg-primary/10" : "border-border bg-surface"
          }`}
        />
        <div className="absolute end-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
          {value && <Check className="size-4 text-primary" aria-hidden />}
          {text && (
            <button
              type="button"
              aria-label="clear"
              onClick={() => {
                setText("");
                onChange(null);
              }}
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </div>
      {listOpen && (
        <ul className="absolute z-30 mt-1 max-h-64 w-full overflow-auto rounded-2xl border border-border bg-popover p-1 text-popover-foreground shadow-xl" role="listbox">
          {items.map((p, i) => (
            <li key={p.id}>
              <button
                id={`${label}-opt-${i}`}
                type="button"
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(p)}
                className={`flex w-full items-start gap-2 rounded-xl px-2 py-2 text-start hover:bg-muted ${i === active ? "bg-muted" : ""}`}
              >
                <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{p.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{p.detail}</span>
                  {prepareSearch(text).alias && <span className="block text-xs text-muted-foreground">{lang === "ar" ? "مطابقة" : lang === "fr" ? "Correspondance" : "Matched"} “{prepareSearch(text).alias}”</span>}
                </span>
              </button>
            </li>
          ))}
          {status === "empty" && <li className="px-2 py-2 text-xs text-muted-foreground">{t("trip.no_matches")}</li>}
          {status === "error" && <li className="px-2 py-2 text-xs text-destructive">{t("trip.search_failed")}</li>}
        </ul>
      )}
      {error ? (
        <p role="alert" className="mt-1 text-[11px] text-destructive">{error}</p>
      ) : (
        !value && text.trim().length > 0 && <p className="mt-1 text-[11px] text-muted-foreground">{t("trip.pick_or_plan")}</p>
      )}
      {allowLocate && (
        <div className="mt-1.5">
          <button
            type="button"
            onClick={locate}
            disabled={locating}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline disabled:opacity-60"
          >
            <LocateFixed className="size-3.5" /> {locating ? t("trip.locating") : t("trip.use_location")}
          </button>
          <p className="mt-0.5 text-[11px] text-muted-foreground">{locError ? t("trip.location_failed") : t("trip.location_help")}</p>
        </div>
      )}
    </div>
  );
});

export default PlaceSearch;
