import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listHostEarnings, getWallet } from "@/lib/sessions.functions";
import { TrendingUp } from "lucide-react";

export const Route = createFileRoute("/_authenticated/host/earnings")({
  component: HostEarnings,
});

function HostEarnings() {
  const eFn = useServerFn(listHostEarnings);
  const wFn = useServerFn(getWallet);
  const { data: earnings = [] } = useQuery({ queryKey: ["host-earnings"], queryFn: () => eFn() });
  const { data: wallet } = useQuery({ queryKey: ["wallet-me"], queryFn: () => wFn() });

  const total = earnings.reduce((s, e) => s + Number(e.amount), 0);

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6">
      <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight">Ingresos</h1>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <div className="brut rounded-2xl bg-electric p-5">
          <div className="font-mono text-[10px] font-bold uppercase tracking-widest">Saldo wallet</div>
          <div className="mt-2 font-display text-3xl font-extrabold">
            {Number(wallet?.balance ?? 0).toLocaleString()} {wallet?.currency ?? "CLP"}
          </div>
        </div>
        <div className="brut rounded-2xl bg-card p-5">
          <div className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            <TrendingUp className="size-3" /> Payouts acumulados
          </div>
          <div className="mt-2 font-display text-3xl font-extrabold">{total.toLocaleString()} CLP</div>
          <div className="mt-1 font-mono text-[10px] uppercase text-muted-foreground">{earnings.length} sesiones</div>
        </div>
      </div>

      <div className="mt-6 space-y-2">
        {earnings.length === 0 && (
          <p className="brut rounded-2xl bg-card p-6 text-center font-mono text-sm text-muted-foreground">
            Sin payouts todavía.
          </p>
        )}
        {earnings.map((e) => (
          <div key={e.id} className="brut flex items-center justify-between rounded-2xl bg-card p-3">
            <div>
              <div className="font-mono text-xs">{e.description}</div>
              <div className="font-mono text-[10px] uppercase text-muted-foreground">
                {new Date(e.created_at).toLocaleString()}
              </div>
            </div>
            <div className="font-display text-lg font-extrabold text-success">
              +{Number(e.amount).toLocaleString()} {e.currency}
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
