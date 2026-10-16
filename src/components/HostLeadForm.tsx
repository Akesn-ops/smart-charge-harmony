import { lazy, Suspense, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCountry } from "@/components/CountryProvider";
import { submitHostLead } from "@/lib/host-leads.functions";
import { readAttribution } from "@/lib/attribution";
import { appName } from "@/lib/brand";
import { friendlyError } from "@/lib/errors";

const PinMap = lazy(() => import("@/components/PinMap"));
const input = "mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary";

/** Public "Become a host, we will call you" form. Works signed out; nothing country-specific is pre-filled. */
export function HostLeadForm({ initialCountry }: { initialCountry?: string }) {
  const { t, i18n } = useTranslation();
  const { countries } = useCountry();
  const lang = i18n.language.slice(0, 2);
  const submit = useServerFn(submitHostLead);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [country, setCountry] = useState(initialCountry ?? "");
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null);
  const [placeNote, setPlaceNote] = useState("");
  const [hasCharger, setHasCharger] = useState(false);
  const [chargerDetails, setChargerDetails] = useState("");
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const selected = countries.find(c => c.code === country);
  const send = useMutation({
    mutationFn: () => {
      const a = readAttribution();
      return submit({ data: {
        name, phone, email, country,
        latitude: pin?.lat, longitude: pin?.lng,
        place_note: placeNote, has_charger: hasCharger, charger_details: hasCharger ? chargerDetails : "",
        message, consent: true as const, language: lang,
        utm_source: a?.utm_source ?? undefined, utm_medium: a?.utm_medium ?? undefined, utm_campaign: a?.utm_campaign ?? undefined, ref_code: a?.ref_code ?? undefined,
        website,
      } });
    },
  });
  const errKey = (send.error as Error | null)?.message;
  const errText = errKey?.startsWith("rate_limited") ? t("host_lead.rate_limited") : send.error ? friendlyError(send.error, t) : undefined;

  if (send.isSuccess) {
    return <div role="status" className="mt-6 rounded-2xl border border-primary/40 bg-primary/10 p-5">
      <p className="font-semibold">{t("host_lead.thanks_title")}</p>
      <p className="mt-1 text-sm text-muted-foreground">{t("host_lead.thanks_body")}</p>
    </div>;
  }
  return <form className="mt-6 space-y-4 rounded-2xl border border-border bg-card p-5" onSubmit={e => { e.preventDefault(); send.mutate(); }}>
    <label className="block"><span className="text-sm font-semibold">{t("host_lead.name")}</span>
      <input required minLength={2} maxLength={80} autoComplete="name" value={name} onChange={e => setName(e.target.value)} className={input} /></label>
    <label className="block"><span className="text-sm font-semibold">{t("host_lead.phone")}</span>
      <input required type="tel" inputMode="tel" dir="ltr" autoComplete="tel" maxLength={24} value={phone} onChange={e => setPhone(e.target.value)} className={input} /></label>
    <label className="block"><span className="text-sm font-semibold">{t("host_lead.email")}</span>
      <input type="email" maxLength={120} autoComplete="email" dir="ltr" value={email} onChange={e => setEmail(e.target.value)} className={input} /></label>
    <label className="block"><span className="text-sm font-semibold">{t("host_lead.country")}</span>
      <select required value={country} onChange={e => { setCountry(e.target.value); setPin(null); }} className={input}>
        <option value="">{t("host_lead.choose_country")}</option>
        {countries.map(c => <option key={c.code} value={c.code}>{c.names[lang] ?? c.names.en ?? c.code}</option>)}
      </select></label>
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold">{t("host_lead.place")}</legend>
      <input maxLength={200} value={placeNote} onChange={e => setPlaceNote(e.target.value)} placeholder={t("host_lead.place_note")} aria-label={t("host_lead.place_note")} className={input} />
      {selected && !pin && <Button type="button" variant="outline" className="h-auto min-h-11 w-full whitespace-normal" onClick={() => setPin({ lat: selected.map_center[0], lng: selected.map_center[1] })}><MapPin />{t("host_lead.drop_pin")}</Button>}
      {pin && <>
        <Suspense fallback={<p className="text-sm text-muted-foreground">{t("common.loading")}</p>}>
          <PinMap lat={pin.lat} lng={pin.lng} onDrag={(lat, lng) => setPin({ lat, lng })} />
        </Suspense>
        <Button type="button" variant="ghost" className="min-h-11" onClick={() => setPin(null)}>{t("host_lead.remove_pin")}</Button>
      </>}
    </fieldset>
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold">{t("host_lead.has_charger")}</legend>
      <div className="flex gap-4 text-sm">
        <label className="flex min-h-11 items-center gap-2"><input type="radio" name="has_charger" checked={hasCharger} onChange={() => setHasCharger(true)} />{t("host_lead.yes")}</label>
        <label className="flex min-h-11 items-center gap-2"><input type="radio" name="has_charger" checked={!hasCharger} onChange={() => setHasCharger(false)} />{t("host_lead.no")}</label>
      </div>
      {hasCharger && <input maxLength={200} value={chargerDetails} onChange={e => setChargerDetails(e.target.value)} placeholder={t("host_lead.charger_details")} aria-label={t("host_lead.charger_details")} className={input} />}
    </fieldset>
    <label className="block"><span className="text-sm font-semibold">{t("host_lead.message")}</span>
      <textarea maxLength={1000} rows={3} value={message} onChange={e => setMessage(e.target.value)} className={input} /></label>
    {/* Honeypot: hidden from people and assistive tech; bots fill it. */}
    <div aria-hidden="true" className="absolute -start-[9999px] h-0 w-0 overflow-hidden"><label>Website<input tabIndex={-1} autoComplete="off" value={website} onChange={e => setWebsite(e.target.value)} /></label></div>
    <label className="flex min-h-11 items-start gap-2 text-sm"><input required type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} className="mt-1" /><span>{t("host_lead.consent", { app: appName(i18n.language) })}</span></label>
    {errText && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{errText}</p>}
    <Button type="submit" disabled={send.isPending || !consent || !country} className="min-h-11 w-full">{send.isPending ? t("common.loading") : t("host_lead.send")}</Button>
  </form>;
}
