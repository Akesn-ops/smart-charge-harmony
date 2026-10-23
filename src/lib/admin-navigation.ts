export type AdminTab = "/admin" | "/admin/network" | "/admin/settings";

/** Legacy links keep their recipient-authorized notification target. */
export function adminDestination(path: string): AdminTab {
  if (path === "/admin/settings") return "/admin/settings";
  if (path === "/admin/growth" || path === "/admin/payments") return "/admin/network";
  return "/admin";
}

export function isAdminRole(roles: readonly string[] | undefined): boolean {
  return roles?.includes("admin") === true;
}

export function newestFirst<T extends { id: string; date: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}