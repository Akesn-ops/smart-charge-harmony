import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { Clock, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { markHoursConfirmed } from "@/lib/host-kit";
import { addChargerClosure, getChargerHours, removeChargerClosure, setChargerHours } from "@/lib/charger-hours.functions";
import { WEEKDAYS, hoursProblem, localParts, openState, type ChargerHours, type HoursRange } from "@/lib/opening-hours";
import { formatDate } from "@/lib/format-date";
import { friendlyError } from "@/lib/errors";

/** Long date for a local calendar day; noon avoids shifting the day in any viewer time zone. */
function dayLabel(date: string) {
  return formatDate(`${date}T12:00:00`);
}

export function OpenStatusLine({ opening, now = Date.now(), className = "" }: { opening?: ChargerHours; now?: number; className?: string }) {
  const { t } = useTranslation();
  if (!opening) return null;
  const state = openState(opening, new Date(now));
  const label = state.kind === "always" ? t("hours.open_24") : state.kind === "open" ? t("hours.open_closes", { time: state.closes }) : !state.opens ? t("hours.closed") : state.weekday === undefined ? t("hours.closed_opens", { time: state.opens }) : t("hours.closed_opens_day", { day: t(`hours.days.${state.weekday}`), time: state.opens });
  const open = state.kind !== "closed";
  return <span className={`inline-flex max-w-full items-start gap-1.5 text-xs ${open ? "text-muted-foreground" : "font-semibold text-destructive"} ${className}`}><Clock aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" /><span className="whitespace-normal break-words">{label}</span></span>;
}

export function WeeklyHours({ opening, bare = false }: { opening: ChargerHours; bare?: boolean }) {
  const { t } = useTranslation();
  const today = localParts(new Date(), opening.time_zone).weekday;
  return <section className={bare ? "" : "mt-6 border-t border-border pt-5"}>
    {!bare && <h2 className="text-sm font-semibold">{t("hours.title")}</h2>}
    {opening.hours.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">{t("hours.open_24")}</p> : <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
      {WEEKDAYS.map((day) => {
        const ranges = opening.hours.filter((h) => h.weekday === day).sort((a, b) => a.opens.localeCompare(b.opens));
        return <div key={day} className={`contents ${day === today ? "font-semibold" : ""}`}>
          <dt>{t(`hours.days.${day}`)}</dt>
          <dd dir="ltr" className="text-end text-muted-foreground rtl:text-start">{ranges.length ? ranges.map((r) => `${r.opens}–${r.closes}`).join(", ") : t("hours.closed")}</dd>
        </div>;
      })}
    </dl>}
    {opening.closures.length > 0 && <p className="mt-2 text-xs text-muted-foreground">{t("hours.closed_on", { dates: opening.closures.slice(0, 5).map(dayLabel).join(" · ") })}</p>}
    <p className="mt-1 text-xs text-muted-foreground">{t("hours.local_time", { zone: opening.time_zone })}</p>
  </section>;
}

type DayRanges = { opens: string; closes: string }[][];

function toDays(hours: HoursRange[]): DayRanges {
  return WEEKDAYS.map((day) => hours.filter((h) => h.weekday === day).sort((a, b) => a.opens.localeCompare(b.opens)).map(({ opens, closes }) => ({ opens, closes })));
}

export function ChargerHoursEditor({ chargerId }: { chargerId: string }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const getFn = useServerFn(getChargerHours);
  const setFn = useServerFn(setChargerHours);
  const addFn = useServerFn(addChargerClosure);
  const removeFn = useServerFn(removeChargerClosure);
  const query = useQuery({ queryKey: ["charger-hours", chargerId], queryFn: () => getFn({ data: { id: chargerId } }), retry: false });
  const [always, setAlways] = useState(true);
  const [days, setDays] = useState<DayRanges>(() => WEEKDAYS.map(() => []));
  const [loaded, setLoaded] = useState(false);
  const [closure, setClosure] = useState("");
  useEffect(() => {
    if (query.data && !loaded) {
      setAlways(query.data.hours.length === 0);
      setDays(toDays(query.data.hours));
      setLoaded(true);
    }
  }, [query.data, loaded]);
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["charger-hours", chargerId] }); void qc.invalidateQueries({ queryKey: ["chargers", "public"] }); void qc.invalidateQueries({ queryKey: ["charger", chargerId] }); };

  const ranges: HoursRange[] = always ? [] : days.flatMap((list, weekday) => list.map((r) => ({ weekday, ...r })));
  const problem = hoursProblem(ranges);
  const save = useMutation({
    mutationFn: () => {
      if (problem) throw new Error("invalid_hours");
      return setFn({ data: { id: chargerId, hours: ranges } });
    },
    onSuccess: () => { toast.success(t("hours.saved")); markHoursConfirmed(chargerId); void qc.invalidateQueries({ queryKey: ["host-setup"] }); refresh(); },
    onError: (e) => toast.error(friendlyError(e, t)),
  });
  const add = useMutation({ mutationFn: (date: string) => addFn({ data: { id: chargerId, date } }), onSuccess: () => { setClosure(""); toast.success(t("hours.closure_added")); refresh(); }, onError: (e) => toast.error(friendlyError(e, t)) });
  const remove = useMutation({ mutationFn: (date: string) => removeFn({ data: { id: chargerId, date } }), onSuccess: () => { toast.success(t("hours.closure_removed")); refresh(); }, onError: (e) => toast.error(friendlyError(e, t)) });

  const update = (day: number, index: number, field: "opens" | "closes", value: string) => setDays((prev) => prev.map((list, d) => d !== day ? list : list.map((r, i) => i === index ? { ...r, [field]: value } : r)));
  const addRange = (day: number) => setDays((prev) => prev.map((list, d) => d !== day ? list : [...list, list.length ? { opens: list[list.length - 1]!.closes === "00:00" ? "00:00" : list[list.length - 1]!.closes, closes: "00:00" } : { opens: "08:00", closes: "22:00" }]));
  const removeRange = (day: number, index: number) => setDays((prev) => prev.map((list, d) => d !== day ? list : list.filter((_, i) => i !== index)));
  const chooseCustom = () => {
    setAlways(false);
    if (days.every((list) => list.length === 0)) setDays(WEEKDAYS.map(() => [{ opens: "08:00", closes: "22:00" }]));
  };
  const today = query.data ? localParts(new Date(), query.data.time_zone).date : undefined;
  const input = "rounded-lg border border-border bg-background px-2 py-1.5 font-mono text-sm focus:border-primary focus:outline-none";

  return <section aria-labelledby="hours-title" className="mt-6 space-y-4 rounded-2xl border border-border bg-card p-6">
    <div>
      <h2 id="hours-title" className="text-lg font-semibold">{t("hours.title")}</h2>
      {query.data && <p className="mt-1 text-xs text-muted-foreground">{t("hours.local_time", { zone: query.data.time_zone })}</p>}
    </div>
    {query.isError && <p role="alert" className="text-sm text-destructive">{friendlyError(query.error, t)}</p>}
    {query.data && <>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">{t("hours.title")}</legend>
        <Button type="button" size="sm" variant={always ? "default" : "outline"} aria-pressed={always} onClick={() => setAlways(true)} className="min-h-11">{t("hours.open_24")}</Button>
        <Button type="button" size="sm" variant={!always ? "default" : "outline"} aria-pressed={!always} onClick={chooseCustom} className="min-h-11">{t("hours.set_hours")}</Button>
      </fieldset>
      {!always && <div className="space-y-3">
        {WEEKDAYS.map((day) => <div key={day} className="flex flex-wrap items-start gap-2 border-b border-border pb-3 last:border-0">
          <span className="w-24 pt-2 text-sm font-semibold">{t(`hours.days.${day}`)}</span>
          <div className="flex flex-1 flex-col gap-2">
            {days[day]!.length === 0 && <span className="pt-2 text-sm text-muted-foreground">{t("hours.closed")}</span>}
            {days[day]!.map((r, i) => <div key={i} className="flex flex-wrap items-center gap-2" dir="ltr">
              <input type="time" aria-label={`${t(`hours.days.${day}`)} ${t("hours.opens")}`} value={r.opens} onChange={(e) => update(day, i, "opens", e.target.value)} className={input} />
              <span aria-hidden="true">–</span>
              <input type="time" aria-label={`${t(`hours.days.${day}`)} ${t("hours.closes")}`} value={r.closes} onChange={(e) => update(day, i, "closes", e.target.value)} className={input} />
              <Button type="button" variant="ghost" size="icon" className="min-h-11 min-w-11" aria-label={t("hours.remove_range")} title={t("hours.remove_range")} onClick={() => removeRange(day, i)}><Trash2 className="size-4" /></Button>
            </div>)}
          </div>
          <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => addRange(day)}><Plus className="size-4" />{t("hours.add_range")}</Button>
        </div>)}
        <p className="text-xs text-muted-foreground">{t("hours.midnight_hint")}</p>
      </div>}
      {problem && <p role="alert" className="text-sm text-destructive">{t(problem === "overlap" ? "hours.error_overlap" : "hours.invalid")}</p>}
      <Button type="button" onClick={() => save.mutate()} disabled={save.isPending || !!problem} className="w-full">{save.isPending ? t("host.form.saving") : t("hours.save")}</Button>

      <div className="border-t border-border pt-4">
        <h3 className="text-sm font-semibold">{t("hours.closures_title")}</h3>
        <form className="mt-2 flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (closure) add.mutate(closure); }}>
          <input type="date" aria-label={t("hours.closure_date")} min={today} value={closure} onChange={(e) => setClosure(e.target.value)} className={input} />
          <Button type="submit" variant="outline" size="sm" className="min-h-11" disabled={!closure || add.isPending}><Plus className="size-4" />{t("hours.add_closure")}</Button>
        </form>
        {query.data.closures.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">{t("hours.no_closures")}</p> : <ul className="mt-2 space-y-1">
          {query.data.closures.map((d) => <li key={d} className="flex items-center justify-between gap-2 text-sm">
            <span>{dayLabel(d)}</span>
            <Button type="button" variant="ghost" size="icon" className="min-h-11 min-w-11" disabled={remove.isPending} aria-label={t("hours.remove_closure", { date: dayLabel(d) })} title={t("hours.remove_closure", { date: dayLabel(d) })} onClick={() => remove.mutate(d)}><Trash2 className="size-4" /></Button>
          </li>)}
        </ul>}
      </div>
    </>}
  </section>;
}
