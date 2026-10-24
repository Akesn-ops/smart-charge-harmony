import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useCountry } from "@/components/CountryProvider";
import { getAccountIntent } from "@/lib/account-intent.functions";

export function useAccountIntent() {
  const { userId } = useCountry();
  const fn = useServerFn(getAccountIntent);
  return useQuery({ queryKey: ["account-intent", userId], queryFn: () => fn(), enabled: !!userId });
}