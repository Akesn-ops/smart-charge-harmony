import { createFileRoute, Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { MapPin, Zap } from "lucide-react";
import { Logo } from "@/components/Logo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/lib/brand";
import { getChargerPreview } from "@/lib/chargers.functions";
import { formatUsd } from "@/lib/country";
import { shareMeta } from "@/lib/share-meta";
import { DetailSkeleton } from "@/components/ListSkeleton";

// Public share target for a charger link. Shows only name, area, power and price;
// everything else (host, address, photos, booking) stays behind sign-in at /app/chargers/$id.
export const Route = createFileRoute("/chargers/$id")({
  loader: async ({ params }) => {
    const parsed = /^[0-9a-f-]{36}$/i.test(params.id) ? params.id : null;
    return {
      charger: parsed ? await getChargerPreview({ data: { id: parsed } }).catch(() => null) : null,
    };
  },
  head: ({ loaderData, params }) => {
    const c = loaderData?.charger;
    const meta = c
      ? shareMeta({
          title: `${[c.name, c.area].filter(Boolean).join(" · ")} | ${APP_NAME}`,
          description: [`${c.power_kw} kW`, `${formatUsd(c.price_per_kwh, c.currency)}/kWh`, c.area]
            .filter(Boolean)
            .join(" · "),
          path: `/chargers/${params.id}`,
        })
      : shareMeta({
          title: `EV charger | ${APP_NAME}`,
          description: "Find and book shared EV charging.",
          path: `/chargers/${params.id}`,
        });
    return { ...meta, meta: [...meta.meta, { name: "robots", content: "noindex" }] };
  },
  pendingComponent: ChargerPreviewPending,
  component: ChargerPreviewPage,
});

function ChargerPreviewPending() {
  const { t } = useTranslation();
  return <DetailSkeleton label={t("common.loading")} />;
}

function ChargerPreviewPage() {
  const { t } = useTranslation();
  const { id } = Route.useParams();
  const { charger: c } = Route.useLoaderData();
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Logo />
          <LanguageSwitcher />
        </div>
      </header>
      <main className="mx-auto max-w-md px-4 py-10">
        {c ? (
          <article className="rounded-2xl border border-border bg-card p-6">
            <h1 className="font-display text-2xl font-extrabold">{c.name}</h1>
            {c.area && (
              <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
                <MapPin className="size-4 shrink-0" />
                {c.area}
              </p>
            )}
            <dl className="mt-6 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-muted p-3">
                <dt className="text-xs text-muted-foreground">{t("driver.power")}</dt>
                <dd className="mt-1 font-display text-lg font-bold">{c.power_kw} kW</dd>
              </div>
              <div className="rounded-xl bg-muted p-3">
                <dt className="text-xs text-muted-foreground">{t("driver.price")}</dt>
                <dd className="mt-1 font-display text-lg font-bold" dir="ltr">
                  {formatUsd(c.price_per_kwh, c.currency)}/kWh
                </dd>
              </div>
            </dl>
            <p className="mt-6 text-sm text-muted-foreground">{t("share.sign_in_note")}</p>
            <Button asChild className="mt-4 w-full">
              <Link to="/app/chargers/$id" params={{ id }}>
                <Zap className="size-4" />
                {t("share.open_charger")}
              </Link>
            </Button>
          </article>
        ) : (
          <div className="text-center">
            <p className="text-sm text-muted-foreground">{t("share.unavailable")}</p>
            <Button asChild className="mt-6">
              <Link to="/app">{t("share.browse")}</Link>
            </Button>
          </div>
        )}
      </main>
    </div>
  );
}
