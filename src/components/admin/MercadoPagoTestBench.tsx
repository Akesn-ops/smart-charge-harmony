import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { APP_NAME } from "@/lib/brand";
import { friendlyError } from "@/lib/errors";
import { formatDateTime } from "@/lib/format-date";
import { mpAdminTestBench, mpAdminTestCharge } from "@/lib/mercadopago.functions";

/** Admin-only test bench for Mercado Pago in test mode: create a charge on a connected host's charger and pay it. */
export function MercadoPagoTestBench() {
  const { t } = useTranslation();
  const benchFn = useServerFn(mpAdminTestBench);
  const chargeFn = useServerFn(mpAdminTestCharge);
  const qc = useQueryClient();
  const bench = useQuery({ queryKey: ["mp-test-bench"], queryFn: () => benchFn() });
  const [chargerId, setChargerId] = useState("");
  const [amount, setAmount] = useState("10000");
  const [fee, setFee] = useState("10");
  const charge = useMutation({
    mutationFn: () => chargeFn({ data: { chargerId, amount: Number(amount), feePercent: Number(fee) } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["mp-test-bench"] }),
  });
  const chargers = bench.data?.chargers ?? [];
  const selected = chargerId || chargers[0]?.id || "";
  if (bench.error) return <p role="alert" className="text-sm text-destructive">{friendlyError(bench.error, t)}</p>;
  if (!bench.data) return null;
  if (!chargers.length) return <p className="text-sm text-muted-foreground">{t("mp.bench_empty")}</p>;
  const valid = !!selected && Number(amount) > 0 && Number(fee) >= 0 && Number(fee) <= 50;
  return (
    <div className="space-y-4">
      <form
        className="grid gap-3 sm:grid-cols-3"
        onSubmit={(e) => { e.preventDefault(); if (valid) { setChargerId(selected); charge.mutate(); } }}
      >
        <label className="text-sm sm:col-span-3">
          <span className="font-medium">{t("mp.bench_charger")}</span>
          <select className="mt-1 block min-h-11 w-full rounded-md border border-border bg-background px-3" value={selected} onChange={(e) => setChargerId(e.target.value)}>
            {chargers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="text-sm">
          <span className="font-medium">{t("mp.bench_amount")}</span>
          <Input className="mt-1 min-h-11" type="number" inputMode="numeric" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} dir="ltr" />
        </label>
        <label className="text-sm">
          <span className="font-medium">{t("mp.bench_fee", { app: APP_NAME })}</span>
          <Input className="mt-1 min-h-11" type="number" inputMode="decimal" min={0} max={50} value={fee} onChange={(e) => setFee(e.target.value)} dir="ltr" />
        </label>
        <Button type="submit" className="min-h-11 self-end" disabled={!valid || charge.isPending}>{t("mp.bench_create")}</Button>
      </form>
      {charge.data && (
        <div className="flex flex-wrap gap-3">
          <Button asChild className="min-h-11"><a href={charge.data.url} target="_blank" rel="noreferrer">{t("mp.bench_open")}</a></Button>
          {charge.data.sandboxUrl && <Button asChild variant="outline" className="min-h-11"><a href={charge.data.sandboxUrl} target="_blank" rel="noreferrer">{t("mp.bench_open_sandbox")}</a></Button>}
        </div>
      )}
      {charge.error && <p role="alert" className="text-sm text-destructive">{friendlyError(charge.error, t)}</p>}
      {bench.data.payments.length > 0 && (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {bench.data.payments.map((p) => (
            <li key={p.id} className="flex min-h-11 flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
              <bdi dir="ltr">{formatDateTime(p.created_at)}</bdi>
              <span dir="ltr">{Number(p.amount).toLocaleString()} {p.currency} · {Number(p.marketplace_fee).toLocaleString()}</span>
              <span className="font-medium">{t(`mp.status_${p.status}`, { defaultValue: p.status })}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
