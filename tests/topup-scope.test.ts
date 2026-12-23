import { describe, expect, it } from "vitest";
import { topUpInScope, topUpOwners } from "../src/lib/topup-scope";

const chile = { country: "CL", currency: "CLP" };
const lebanon = { country: "LB", currency: "USD" };

describe("wallet top-up scope", () => {
  it("lets a global admin handle every top-up", () => {
    expect(topUpInScope(null, undefined, "USD")).toBe(true);
    expect(topUpInScope(null, chile, "CLP")).toBe(true);
  });

  it("limits a regional admin to their own country and its currency", () => {
    expect(topUpInScope(["CL"], chile, "CLP")).toBe(true);
    expect(topUpInScope(["CL"], lebanon, "USD")).toBe(false);
    expect(topUpInScope(["CL"], chile, "USD")).toBe(false);
    expect(topUpInScope(["CL"], undefined, "CLP")).toBe(false);
  });

  it("finds only requesters from the admin's countries", async () => {
    const tables: Record<string, unknown[]> = {
      profiles: [{ id: "a", country: "CL" }, { id: "b", country: "LB" }, { id: "c", country: null }],
      countries: [{ code: "CL", currency: "CLP" }],
    };
    const client = { from: (t: string) => ({ select: () => ({ in: async () => ({ data: tables[t], error: null }) }) }) };
    const owners = await topUpOwners(client, ["CL"], ["a", "b", "c"]);
    expect([...owners]).toEqual([["a", chile]]);
  });
});
