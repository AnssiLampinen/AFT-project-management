import { describe, expect, it } from "vitest";
import { slugify, uniqueSlug } from "./slug";

describe("slugify", () => {
  it("makes valid slugs", () => {
    expect(slugify("Systems & Data")).toBe("systems-data");
    expect(slugify("  Äänentoisto  ")).toBe("aanentoisto");
    expect(slugify("!!!")).toBe("team");
  });
  it("matches the database slug check", () => {
    for (const name of ["A--B", "-x-", "Low Voltage 2", "x".repeat(80) + " y"]) {
      expect(slugify(name)).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });
});

describe("uniqueSlug", () => {
  it("adds a number when taken", () => {
    expect(uniqueSlug("battery", new Set())).toBe("battery");
    expect(uniqueSlug("battery", new Set(["battery", "battery-2"]))).toBe("battery-3");
  });
});
