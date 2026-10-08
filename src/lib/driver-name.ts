/** Only this abbreviated value may cross the host-facing boundary. */
export function abbreviatedDriverName(fullName: string | null | undefined): string | null {
  const parts = fullName?.trim().split(/\s+/).filter(Boolean) ?? [];
  const first = parts[0];
  if (!first) return null;
  if (parts.length === 1) return first;
  const last = parts.at(-1);
  const initial = last ? Array.from(last)[0] : undefined;
  return initial ? `${first} ${initial}.` : first;
}