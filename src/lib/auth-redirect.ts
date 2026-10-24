/** Accepts only same-site signed-in paths, so sign-in can return a visitor to where they were going. */
export function safeRedirect(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 300) return undefined;
  return /^\/(app|host|admin|account)(\/[^/\\]|[?#]|$)/.test(value) && !value.includes("//")
    ? value
    : undefined;
}

export const redirectSearch = (search: Record<string, unknown>): { redirect?: string } => {
  const redirect = safeRedirect(search.redirect);
  return redirect ? { redirect } : {};
};
