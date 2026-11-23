/** Chargers a signed-in driver sees: only those of their account country (rule 4 of docs/design-principles.md). */
export function chargersInCountry<T extends { country: string }>(chargers: readonly T[], country?: string): T[] {
  return country ? chargers.filter((c) => c.country === country) : [...chargers];
}
