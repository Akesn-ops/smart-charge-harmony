import { inScope, type AdminScope } from "./admin-scope";

/** The account country of the person who asked for a top-up, with that country's currency. */
export type TopUpOwner = { country: string; currency: string };

/**
 * A global admin handles every top-up. A regional admin handles one only when the requester's account
 * country is assigned to them and the request is in that country's currency.
 */
export function topUpInScope(scope: AdminScope, owner: TopUpOwner | undefined, currency: string): boolean {
  return scope === null || (!!owner && inScope(scope, owner.country) && owner.currency === currency);
}

/** Looks up the requesters' countries (service-role client). Nothing is needed for a global admin. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function topUpOwners(serviceClient: any, scope: AdminScope, userIds: string[]): Promise<Map<string, TopUpOwner>> {
  const owners = new Map<string, TopUpOwner>();
  if (scope === null || !scope.length || !userIds.length) return owners;
  const [profiles, countries] = await Promise.all([
    serviceClient.from("profiles").select("id,country").in("id", [...new Set(userIds)]),
    serviceClient.from("countries").select("code,currency").in("code", [...scope]),
  ]);
  if (profiles.error) throw new Error(profiles.error.message);
  if (countries.error) throw new Error(countries.error.message);
  const currency = new Map<string, string>((countries.data ?? []).map((c: { code: string; currency: string }) => [c.code, c.currency]));
  for (const p of (profiles.data ?? []) as { id: string; country: string | null }[]) {
    const code = p.country ? currency.get(p.country) : undefined;
    if (p.country && code) owners.set(p.id, { country: p.country, currency: code });
  }
  return owners;
}
