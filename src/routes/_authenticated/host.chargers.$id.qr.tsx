import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { QrCode } from "@/components/QrCode";

export const Route = createFileRoute("/_authenticated/host/chargers/$id/qr")({
  head: () => ({
    meta: [
      { title: "Código QR del cargador | ChargeLink" },
      { name: "description", content: "Imprime el código QR de tu cargador para que los conductores hagan check-in e inicien su sesión." },
      { property: "og:title", content: "Código QR del cargador | ChargeLink" },
      { property: "og:description", content: "Imprime el código QR de tu cargador para que los conductores hagan check-in e inicien su sesión." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ChargerQrPage,
});

function ChargerQrPage() {
  const { t } = useTranslation();
  const { id } = Route.useParams();
  const [uid, setUid] = useState<string | null>(null);
  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => setUid(data.user?.id ?? null));
  }, []);

  const { data: c } = useQuery({
    queryKey: ["host-charger", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("chargers").select("id,name,city,qr_code,host_id").eq("id", id).single();
      if (error) throw new Error(error.message);
      return data;
    },
    enabled: !!id,
  });

  if (!c) return <div className="p-10 text-center font-mono text-xs text-muted-foreground">{t("common.loading")}</div>;
  if (uid && c.host_id !== uid) {
    return <div className="p-10 text-center font-mono text-xs text-destructive">{t("qr_page.not_yours")}</div>;
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 py-8">
      <div className="rounded-2xl border border-border bg-card p-6 text-center shadow-lg shadow-primary/5">
        <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          {t("qr_page.checkin_code")}
        </div>
        <h1 className="mt-2 font-display text-2xl font-extrabold uppercase">{c.name}</h1>
        <p className="mt-1 font-mono text-[10px] uppercase text-muted-foreground">{c.city}</p>

        <div className="mt-6 flex justify-center">
          <QrCode value={c.qr_code} size={240} />
        </div>

        <div className="mt-4 rounded-xl border border-border bg-background p-3">
          <div className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">
            {t("qr_page.manual_code")}
          </div>
          <code className="mt-1 block break-all font-mono text-[11px] font-bold text-primary">{c.qr_code}</code>
        </div>

        <p className="mt-4 font-mono text-[10px] uppercase text-muted-foreground">
          {t("qr_page.print_note")}
        </p>
      </div>
    </main>
  );
}
