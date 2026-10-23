import { describe, expect, it } from "vitest";
import { adminDestination, isAdminRole, newestFirst } from "../src/lib/admin-navigation";

describe("admin access and navigation", () => {
  it("never permits an unresolved or non-admin role", () => {
    expect(isAdminRole(undefined)).toBe(false);
    expect(isAdminRole([])).toBe(false);
    expect(isAdminRole(["driver", "host"])).toBe(false);
    expect(isAdminRole(["admin", "driver"])).toBe(true);
  });
  it("keeps all seven old admin destinations in the three tabs", () => {
    expect(["/admin", "/admin/chargers", "/admin/support", "/admin/leads"].map(adminDestination)).toEqual(["/admin", "/admin", "/admin", "/admin"]);
    expect(adminDestination("/admin/growth")).toBe("/admin/network");
    expect(adminDestination("/admin/payments")).toBe("/admin/network");
    expect(adminDestination("/admin/settings")).toBe("/admin/settings");
  });
  it("combines task types newest first without mutating the source", () => {
    const rows = [{ id: "charger", date: "2026-10-21T10:00:00Z" }, { id: "lead", date: "2026-10-23T09:00:00Z" }, { id: "support", date: "2026-10-22T12:00:00Z" }];
    expect(newestFirst(rows).map(r => r.id)).toEqual(["lead", "support", "charger"]);
    expect(rows[0]?.id).toBe("charger");
  });
});