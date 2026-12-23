import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { friendlyError } from "@/lib/errors";
import { mpConnectStart, mpDisconnect, mpHostStatus } from "@/lib/mercadopago.functions";

/** Host card to connect their own Mercado Pago account. Shows nothing where payments are not set up. */
export function MercadoPagoConnect() {
  const { t } = useTranslation();
  // Set by the OAuth callback when it sends the host back here.
  const result = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("mp");
  const statusFn = useServerFn(mpHostStatus);
  const startFn = useServerFn(mpConnectStart);
  const stopFn = useServerFn(mpDisconnect);
  const qc = useQueryClient();
  const status = useQuery({ queryKey: ["mp-host-status"], queryFn: () => statusFn() });
  const connect = useMutation({ mutationFn: () => startFn(), onSuccess: ({ url }) => { window.location.assign(url); } });
  const disconnect = useMutation({ mutationFn: () => stopFn(), onSuccess: () => void qc.invalidateQueries({ queryKey: ["mp-host-status"] }) });
  if (!status.data?.available) return null;
  const connected = status.data.connected;
  return (
    <section className="mt-6 rounded-2xl border border-border bg-card p-5" aria-labelledby="mp-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="mp-title" className="text-base font-semibold">{connected ? t("mp.connected") : t("mp.title")}</h2>
        {status.data.test && <span className="rounded-full bg-muted px-3 py-1 text-sm text-muted-foreground">{t("mp.test_badge")}</span>}
      </div>
      <div className="mt-4">
        {connected ? (
          <Button type="button" variant="outline" className="min-h-11" disabled={disconnect.isPending} onClick={() => disconnect.mutate()}>{t("mp.disconnect")}</Button>
        ) : (
          <Button type="button" className="min-h-11" disabled={connect.isPending} onClick={() => connect.mutate()}>{t("mp.connect")}</Button>
        )}
      </div>
      {result === "error" && !connected && <p role="alert" className="mt-3 text-sm text-destructive">{t("mp.connect_error")}</p>}
      {(connect.error || disconnect.error) && <p role="alert" className="mt-3 text-sm text-destructive">{friendlyError(connect.error ?? disconnect.error, t)}</p>}
    </section>
  );
}
