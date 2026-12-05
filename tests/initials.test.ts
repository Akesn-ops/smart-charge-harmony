import { describe, expect, it } from "vitest";
import { initialsOf } from "@/lib/initials";

describe("initialsOf", () => {
  it("takes the first and last word", () => {
    expect(initialsOf("Raúl Furet")).toBe("RF");
    expect(initialsOf("  ana maría  lópez ")).toBe("AL");
  });
  it("uses one letter for one word and nothing for no name", () => {
    expect(initialsOf("Wasla")).toBe("W");
    expect(initialsOf("")).toBe("");
    expect(initialsOf(null)).toBe("");
  });
});
