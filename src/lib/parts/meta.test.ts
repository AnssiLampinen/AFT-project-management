import { describe, expect, it } from "vitest";
import { formatQuantity, nextPartStatus, parsePartFilter, partFilterQuery } from "./meta";

const U = "3f1c2b4a-1111-4222-8333-444455556666";

describe("nextPartStatus", () => {
  it("follows the normal path", () => {
    expect(nextPartStatus("requested")).toBe("sourcing");
    expect(nextPartStatus("ordered")).toBe("received");
  });
  it("stops at the end and when cancelled", () => {
    expect(nextPartStatus("received")).toBeNull();
    expect(nextPartStatus("cancelled")).toBeNull();
  });
});

describe("parsePartFilter", () => {
  it("uses the given default scope", () => {
    expect(parsePartFilter({}, "waiting")).toEqual({
      scope: "waiting",
      status: "open",
      unit: null,
      handler: null,
      q: "",
    });
    expect(parsePartFilter({}, "all").scope).toBe("all");
  });
  it("drops invalid values", () => {
    const f = parsePartFilter({ scope: "x", status: "bogus", unit: "nope" }, "all");
    expect([f.scope, f.status, f.unit]).toEqual(["all", "open", null]);
  });
  it("round-trips through the query string", () => {
    const f = parsePartFilter({ scope: "mine", status: "ordered", unit: U, handler: U, q: "bolt" }, "all");
    const qs = new URLSearchParams(partFilterQuery(f).slice(1));
    expect(parsePartFilter(Object.fromEntries(qs), "waiting")).toEqual(f);
  });
});

describe("formatQuantity", () => {
  it("trims trailing zeros", () => {
    expect(formatQuantity(2)).toBe("2");
    expect(formatQuantity(2.5)).toBe("2.5");
    expect(formatQuantity(0.1234)).toBe("0.123");
  });
});
