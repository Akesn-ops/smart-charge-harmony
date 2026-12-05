import { describe, expect, it } from "vitest";
import { adminsForCountry, inScope, isMissing, requireAdmin, restrictToScope, visibleCountries } from "../src/lib/admin-scope";

describe("admin scope", () => {
  it("global admins see every country", () => {
    expect(inScope(null, "LB")).toBe(true);
    expect(inScope(null, null)).toBe(true);
    expect(visibleCountries(null, ["LB", "CL"])).toEqual(["LB", "CL"]);
  });

  it("regional admins see only their countries", () => {
    expect(inScope(["CL"], "CL")).toBe(true);
    expect(inScope(["CL"], "LB")).toBe(false);
    expect(inScope(["CL"], null)).toBe(false);
    expect(visibleCountries(["CL"], ["LB", "CL", "MA"])).toEqual(["CL"]);
  });

  it("restricts queries only for regional admins", () => {
    const calls: unknown[][] = [];
    const query = { in(column: string, values: readonly string[]) { calls.push([column, values]); return query; } };
    restrictToScope(query, null);
    expect(calls).toEqual([]);
    restrictToScope(query, ["CL"], "chargers.country");
    restrictToScope(query, []);
    expect(calls).toEqual([["chargers.country", ["CL"]], ["country", ["-"]]]);
  });

  it("reads the scope from my_admin_scope", async () => {
    const client = (result: unknown) => ({ rpc: async () => ({ data: result, error: null }) });
    await expect(requireAdmin(client({ admin: true, countries: null }), "u")).resolves.toBeNull();
    await expect(requireAdmin(client({ admin: true, countries: ["CL"] }), "u")).resolves.toEqual(["CL"]);
    await expect(requireAdmin(client({ admin: false, countries: null }), "u")).rejects.toThrow("Not authorized");
  });

  it("falls back to the role check only while the function is missing", async () => {
    const missing = { rpc: async (name: string) => (name === "my_admin_scope" ? { data: null, error: { code: "PGRST202" } } : { data: true, error: null }) };
    await expect(requireAdmin(missing, "u")).resolves.toBeNull();
    const broken = { rpc: async (name: string) => (name === "my_admin_scope" ? { data: null, error: { code: "57014", message: "timeout" } } : { data: true, error: null }) };
    await expect(requireAdmin(broken, "u")).rejects.toThrow("Not authorized");
    expect(isMissing({ message: "relation \"admin_countries\" does not exist" })).toBe(true);
  });

  it("notifies global admins and the admins of that country", async () => {
    const tables: Record<string, unknown[]> = {
      user_roles: [{ user_id: "ahmad" }, { user_id: "chile" }, { user_id: "maroc" }],
      admin_countries: [{ user_id: "chile", country: "CL" }, { user_id: "maroc", country: "MA" }],
    };
    const client = {
      from: (table: string) => {
        const result = { data: tables[table], error: null };
        const chain = { select: () => chain, eq: () => result, in: () => result };
        return chain;
      },
    };
    await expect(adminsForCountry(client, "CL")).resolves.toEqual(["ahmad", "chile"]);
    await expect(adminsForCountry(client, "LB")).resolves.toEqual(["ahmad"]);
    await expect(adminsForCountry(client, null)).resolves.toEqual(["ahmad"]);
  });
});
