/**
 * Regional administrators (ADM-01). An admin with no assigned countries is a global admin and sees every
 * country; an admin with assigned countries (table `admin_countries`) sees and acts only on those.
 * `null` means "all countries".
 */
export type AdminScope = readonly string[] | null;

/** Whether a row of `country` is within the admin's scope. Rows without a country are for global admins only. */
export function inScope(scope: AdminScope, country: string | null | undefined): boolean {
  return scope === null || (!!country && scope.includes(country));
}

/** Countries the admin may see, out of a list (all of them for a global admin). */
export function visibleCountries<T extends string>(scope: AdminScope, countries: readonly T[]): T[] {
  return scope === null ? [...countries] : countries.filter((c) => scope.includes(c));
}

/** Adds `.in(column, scope)` to a Supabase query for a scoped admin; a global admin's query is unchanged. */
export function restrictToScope<Q extends { in: (column: string, values: readonly string[]) => Q }>(query: Q, scope: AdminScope, column = "country"): Q {
  if (scope === null) return query;
  // An admin with an empty scope matches nothing ("-" is never a country code).
  return query.in(column, scope.length ? scope : ["-"]);
}

/** True when a database error means the ADM-01 table or function has not been created yet. */
export function isMissing(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return ["PGRST202", "PGRST205", "42883", "42P01"].includes(error.code ?? "") || /does not exist|could not find/i.test(error.message ?? "");
}

/**
 * Throws unless the signed-in user is an admin, and returns their scope. Uses `my_admin_scope()`;
 * until that database function exists it falls back to the plain admin check (global scope).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function requireAdmin(supabase: any, userId: string): Promise<AdminScope> {
  const { data, error } = await supabase.rpc("my_admin_scope");
  if (!error) {
    const result = data as { admin?: boolean; countries?: string[] | null } | null;
    if (!result?.admin) throw new Error("Not authorized");
    return result.countries ?? null;
  }
  // Only fall back while the function does not exist yet; any other error must not widen a regional admin's scope.
  if (!isMissing(error)) throw new Error("Not authorized");
  const { data: isAdmin, error: roleError } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (roleError || isAdmin !== true) throw new Error("Not authorized");
  return null;
}

/**
 * Admins who should hear about something in `country`: global admins plus admins assigned to that country.
 * Takes the service-role client. Until `admin_countries` exists every admin counts as global.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function adminsForCountry(serviceClient: any, country: string | null | undefined): Promise<string[]> {
  const { data: admins, error } = await serviceClient.from("user_roles").select("user_id").eq("role", "admin");
  if (error) throw new Error(error.message);
  const ids = [...new Set(((admins ?? []) as { user_id: string }[]).map((a) => a.user_id))];
  const { data: assigned, error: scopeError } = await serviceClient.from("admin_countries").select("user_id,country").in("user_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
  if (scopeError) {
    if (isMissing(scopeError)) return ids;
    throw new Error(scopeError.message);
  }
  const byAdmin = new Map<string, string[]>();
  for (const row of (assigned ?? []) as { user_id: string; country: string }[]) byAdmin.set(row.user_id, [...(byAdmin.get(row.user_id) ?? []), row.country]);
  return ids.filter((id) => inScope(byAdmin.get(id) ?? null, country));
}
