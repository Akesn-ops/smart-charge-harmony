import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, CalendarCheck, PlugZap, Zap } from "lucide-react";
import { getProfile } from "@/lib/profiles.functions";
import { listMySessions } from "@/lib/sessions.functions";
import { listMyReservations } from "@/lib/reservations.functions";
import { listPublicChargers } from "@/lib/chargers.functions";
import { preloadMap } from "@/lib/map-style";
import { splitBookings } from "@/lib/bookings";
import { chargersInCountry } from "@/lib/country-chargers";
import { nearestFirst } from "@/lib/nearest";
import { formatDateTime } from "@/lib/format-date";
import { formatUsd } from "@/lib/country";
import { useCountry } from "@/components/CountryProvider";
import { useMyRoles } from "@/hooks/useMyRoles";
import { Button } from "@/components/ui/button";

/** Signed-in Home, top section: a greeting, the booking in progress (if any) and the nearest chargers of the person's country. */
export function ForYou() {
  const { t, i18n } = useTranslation();
  const { settings } = useCountry();
  const profileFn = useServerFn(getProfile);
  const sessionsFn = useServerFn(listMySessions);
  const reservationsFn = useServerFn(listMyReservations);
  const { data: profile } = useQuery({ queryKey: ["profile"], queryFn: () => profileFn() });
  // Signed-in people usually open the map next: fetch its code while the home screen is idle.
  useEffect(() => {
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    if (idle) idle(preloadMap);
    else window.setTimeout(preloadMap, 1500);
  }, []);
  const sessions = useQuery({ queryKey: ["my-sessions"], queryFn: () => sessionsFn() });
  const reservations = useQuery({ queryKey: ["my-reservations"], queryFn: () => reservationsFn() });
  const chargers = useQuery({ queryKey: ["chargers", "public"], queryFn: () => listPublicChargers(), staleTime: 60_000 });
  const { data: roles } = useMyRoles();
  const isHost = roles?.includes("host") ?? false;

  // Distances from the driver when location is already allowed (never asks), otherwise from the country centre.
  const [origin, setOrigin] = useState<[number, number] | undefined>();
  useEffect(() => {
    if (!("geolocation" in navigator) || !navigator.permissions?.query) return;
    navigator.permissions.query({ name: "geolocation" }).then((status) => {
      if (status.state !== "granted") return;
      navigator.geolocation.getCurrentPosition(({ coords }) => setOrigin([coords.latitude, coords.longitude]), () => {}, { maximumAge: 300_000, timeout: 10_000 });
    }).catch(() => {});
  }, []);
  const from = origin ?? settings?.mapCenter;

  const nearby = useMemo(() => {
    const list = chargersInCountry(chargers.data ?? [], settings?.code);
    return from ? nearestFirst(list, from).slice(0, 3) : list.slice(0, 3);
  }, [chargers.data, settings?.code, from]);

  const { currentSessions, currentReservations } = splitBookings(reservations.data ?? [], sessions.data ?? []);
  const session = currentSessions[0];
  const reservation = currentReservations[0];
  const firstName = profile?.full_name?.trim().split(/\s+/)[0] ?? "";

  return (
    <section className="opening-section opening-container for-you" aria-labelledby="for-you-title">
      <h2 id="for-you-title" className="for-you-title">{firstName ? t("for_you.hello", { name: firstName }) : t("for_you.hello_plain")}</h2>

      {session && (
        <Link to="/app/sessions/$id" params={{ id: session.id }} className="for-you-next">
          <Zap className="size-5 shrink-0" />
          <span className="min-w-0 flex-1"><strong className="block">{t("for_you.current_session")}</strong><span className="block truncate">{session.chargers?.name}</span></span>
          <ArrowRight className="size-5 shrink-0 rtl:rotate-180" />
        </Link>
      )}
      {!session && reservation && (
        <Link to="/app/reservations/$id" params={{ id: reservation.id }} className="for-you-next">
          <CalendarCheck className="size-5 shrink-0" />
          <span className="min-w-0 flex-1"><strong className="block">{t("for_you.next_booking")}</strong><span className="block truncate">{reservation.chargers?.name} · {formatDateTime(reservation.start_at, i18n.language)}</span></span>
          <ArrowRight className="size-5 shrink-0 rtl:rotate-180" />
        </Link>
      )}

      <div className="for-you-heading">
        <h3>{t("for_you.nearby")}</h3>
        <Link to="/app" className="for-you-link">{t("for_you.see_map")}<ArrowRight className="size-4 rtl:rotate-180" /></Link>
      </div>
      {chargers.isPending ? null : nearby.length === 0 ? (
        <div className="for-you-empty" role="status">
          <p>{t("explore.none_in_country")}</p>
          <Button asChild className="min-h-11"><Link to={isHost ? "/host/new" : "/become-host"}>{t("nav.become_host")}</Link></Button>
        </div>
      ) : (
        <ul className="for-you-cards">
          {nearby.map((c) => (
            <li key={c.id}>
              <Link to="/app/chargers/$id" params={{ id: c.id }} className="for-you-card">
                {c.photo_url ? <img src={c.photo_url} alt="" width={320} height={180} loading="lazy" decoding="async" /> : <span className="for-you-card-art"><PlugZap /></span>}
                <span className="for-you-card-body">
                  <strong>{c.name}</strong>
                  <span>{Number(c.power_kw) > 0 ? `${c.power_kw} kW · ` : ""}{c.city ?? ""}</span>
                  <span className="for-you-price"><bdi dir="ltr">{formatUsd(c.price_per_kwh, c.currency)}</bdi> /kWh</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
