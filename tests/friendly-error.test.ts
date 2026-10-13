import { describe, expect, it } from "vitest";
import type { TFunction } from "i18next";
import { friendlyError } from "@/lib/errors";

const t = ((key: string) => `t:${key}`) as unknown as TFunction;

describe("friendlyError", () => {
  it("maps known server errors to translation keys", () => {
    expect(friendlyError(new Error("charger_no_power"), t)).toBe("t:power.booking_blocked");
    expect(friendlyError(new Error("charger_closed"), t)).toBe("t:hours.booking_closed");
    expect(friendlyError(new Error("Invalid login credentials"), t)).toBe("t:errors.invalid_credentials");
    expect(friendlyError("rate_limited", t)).toBe("t:errors.rate_limited");
    expect(friendlyError(new Error("route_failed"), t)).toBe("t:errors.route_failed");
  });
  it("hides raw database errors behind the generic message", () => {
    expect(friendlyError(new Error('duplicate key value violates unique constraint "x"'), t)).toBe("t:errors.generic");
  });
  it("falls back to the generic message for empty or unknown input", () => {
    expect(friendlyError(undefined, t)).toBe("t:errors.generic");
    expect(friendlyError(42, t)).toBe("t:errors.generic");
  });
});
