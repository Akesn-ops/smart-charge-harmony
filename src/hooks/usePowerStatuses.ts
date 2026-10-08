import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { listPowerStatuses } from "@/lib/power.functions";

export function usePowerStatuses() {
  const list = useServerFn(listPowerStatuses);
  const query = useQuery({ queryKey: ["charger-power"], queryFn: () => list(), staleTime: 30_000, refetchInterval: 60_000 });
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 30_000); return () => window.clearInterval(timer); }, []);
  return { ...query, now, reports: new Map((query.data ?? []).map((report) => [report.charger_id, report])) };
}