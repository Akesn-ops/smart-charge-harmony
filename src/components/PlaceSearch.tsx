import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useServerFn } from "@tanstack/react-start";
import { LocateFixed, MapPin, X } from "lucide-react";
import { reversePlace, searchPlaces } from "@/lib/places.functions";
import type { Place } from "@/lib/trip";

export default function PlaceSearch({
  label,
  placeholder,
  value,
  onChange,
  allowLocate,
  near,
}: {
  label: string;
  placeholder: string;
  value: Place | null;
  onChange: (p: Place | null) => void;
  allowLocate?: boolean;
  near?: [number, number];
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith("en") ? "en" : "ar";
  const [text, setText] = useState(value?.name ?? "");
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Place[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "empty" | "error">("idle");
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState(false);
  const search = useServerFn(searchPlaces);
  const reverse = useServerFn(reversePlace);
  const reqId = useRef(0);

  useEffect(() => {
    setText(value?.name ?? "");
  }, [value]);

  useEffect(() => {
    if (value && text === value.name) return;
    const q = text.trim();
    if (q.length < 2) {
      setItems([]);
      setStatus("idle");
      return;
    }
    const id = ++reqId.current;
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
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, lang]);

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

  return (
    <div className="relative">
      <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{label}</span>
      <div className="relative mt-1">
        <input
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (value) onChange(null);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder={placeholder}
          role="combobox"
          aria-expanded={open && items.length > 0}
          aria-label={label}
          className="w-full rounded-2xl border border-border bg-surface py-2 pe-9 ps-3 text-sm outline-none focus:border-primary"
        />
        {text && (
          <button
            type="button"
            aria-label="clear"
            onClick={() => {
              setText("");
              onChange(null);
            }}
            className="absolute end-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        )}
      </div>
      {open && (items.length > 0 || status === "empty" || status === "error") && !value && (
        <ul className="absolute z-30 mt-1 max-h-64 w-full overflow-auto rounded-2xl border border-border bg-popover p-1 text-popover-foreground shadow-xl" role="listbox">
          {items.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                role="option"
                aria-selected={false}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange(p);
                  setOpen(false);
                }}
                className="flex w-full items-start gap-2 rounded-xl px-2 py-2 text-start hover:bg-muted"
              >
                <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{p.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{p.detail}</span>
                </span>
              </button>
            </li>
          ))}
          {status === "empty" && <li className="px-2 py-2 text-xs text-muted-foreground">{t("trip.no_matches")}</li>}
          {status === "error" && <li className="px-2 py-2 text-xs text-destructive">{t("trip.search_failed")}</li>}
        </ul>
      )}
      {!value && text.trim().length >= 2 && !open && status !== "loading" && (
        <p className="mt-1 text-[11px] text-muted-foreground">{t("trip.pick_suggestion")}</p>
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
}
