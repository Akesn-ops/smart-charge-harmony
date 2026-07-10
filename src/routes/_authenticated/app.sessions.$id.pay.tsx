import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { getSession, settleSession, getWallet } from "@/lib/sessions.functions";
import { ReviewForm } from "@/components/ReviewForm";

export const Route = createFileRoute("/_authenticated/app/sessions/$id/pay")({
  component: SessionPay,
});

function SessionPay() {
  const { id } = Route.useParams();
  const [paid, setPaid] = useState(false);

  const getFn = useServerFn(getSession);
  const settleFn = useServerFn(settleSession);
  const { data: s } = useQuery({
    queryKey: ["session", id, "pay"],
    queryFn: () => getFn({ data: { id } }),
  });
  const { data: wallet, refetch: refetchWallet } = useQuery({
    queryKey: ["wallet-me"],
    queryFn: () => getWallet(),
  });
  const pay = useMutation({
    mutationFn: () => settleFn({ data: { id } }),
    onSuccess: () => {
      setPaid(true);
      void refetchWallet();
    },
  });

  if (!s) return <div className="p-10 text-center font-mono text-xs">Cargando…</div>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const c = (s as any).chargers as { name: string; currency: string };
  const cost = Number(s.final_cost ?? s.total_cost ?? 0);
  const bal = Number(wallet?.balance ?? 0);

  return (
    <main className="mx-auto w-full max-w-md px-4 py-6">
      <div className="brut rounded-2xl bg-card p-6">
        <h1 className="font-display text-2xl font-extrabold uppercase">Resumen</h1>
        <p className="mt-1 font-mono text-xs text-muted-foreground">{c.name}</p>
        <div className="mt-4 space-y-2 font-mono text-sm">
          <Row label="Energía" value={`${Number(s.live_kwh).toFixed(2)} kWh`} />
          <Row label="Total" value={`${cost.toLocaleString()} ${c.currency}`} bold />
          <Row label="Tu wallet" value={`${bal.toLocaleString()} ${wallet?.currency ?? "CLP"}`} />
        </div>

        {!paid ? (
          <>
            <button
              onClick={() => pay.mutate()}
              disabled={pay.isPending || cost === 0 || bal < cost}
              className="brut mt-6 w-full rounded-2xl bg-electric py-3 font-display font-extrabold uppercase text-ink disabled:opacity-50"
            >
              {pay.isPending ? "Procesando…" : bal < cost ? "Saldo insuficiente" : `Pagar ${cost.toLocaleString()} ${c.currency}`}
            </button>
            <p className="mt-2 text-center font-mono text-[10px] uppercase text-muted-foreground">
              Pago simulado desde tu wallet
            </p>
            {pay.error && <p className="mt-2 font-mono text-xs text-destructive">{(pay.error as Error).message}</p>}
          </>
        ) : (
          <div className="mt-6 rounded-2xl bg-success p-4 text-center font-display text-lg font-extrabold uppercase text-ink">
            ✓ Pago confirmado
          </div>
        )}
      </div>

      {paid && (
        <div className="mt-6">
          <ReviewForm sessionId={id} authorRole="driver" />
          <Link to="/app/history" className="mt-4 block text-center font-mono text-xs underline">
            Ver historial →
          </Link>
        </div>
      )}
    </main>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex justify-between border-b border-border py-1">
      <span className="text-muted-foreground">{label}</span>
      <span className={bold ? "font-display text-lg font-extrabold" : ""}>{value}</span>
    </div>
  );
}
