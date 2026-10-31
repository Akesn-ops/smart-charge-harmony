import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listLastWorked } from "@/lib/charge-reports.functions";

export function useLastWorked() {
  const list = useServerFn(listLastWorked);
  const query = useQuery({ queryKey: ["charger-last-worked"], queryFn: () => list(), staleTime: 60_000, refetchInterval: 120_000 });
  return new Map((query.data ?? []).map((r) => [r.charger_id, r.last_worked_at]));
}
