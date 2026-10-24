import { describe, expect, it } from "vitest";
import { intentDestination, usesBothModes, MODE_NOTIFICATION_KINDS } from "../src/lib/account-intent";
import { readFileSync } from "node:fs";

describe("account intent rules", () => {
  it("Charge my car lands on the map", () => expect(intentDestination("driver", false)).toBe("/app"));
  it("Earn with my charger starts first charger registration", () => expect(intentDestination("host", false)).toBe("/host/new"));
  it("Both starts first charger registration", () => expect(intentDestination("both", false)).toBe("/host/new"));
  it("existing hosts retain access to their home", () => expect(intentDestination("host", true)).toBe("/host"));
  it("switches only for both-mode accounts including legacy dual roles", () => {
    expect(usesBothModes("driver", ["driver", "host"])).toBe(false);
    expect(usesBothModes("host", ["driver", "host"])).toBe(false);
    expect(usesBothModes("both", ["driver"])).toBe(true);
    expect(usesBothModes(null, ["driver", "host"])).toBe(true);
    expect(usesBothModes(null, ["driver"])).toBe(false);
  });
  it("driver notifications exclude host and admin events", () => {
    expect(MODE_NOTIFICATION_KINDS.driver).toEqual(["power", "payment_ready", "support_reply"]);
  });
  it("host notifications exclude driver payment and power events", () => {
    expect(MODE_NOTIFICATION_KINDS.host).toEqual(["booking", "booking_cancelled", "charger_approved", "charger_rejected", "support_reply"]);
  });
  it("intent saving never assigns roles", () => {
    const source = readFileSync("src/lib/account-intent.functions.ts", "utf8");
    expect(source).not.toMatch(/from\(["']user_roles|chooseRole/);
  });
});