import { describe, expect, it } from "vitest";
import { borrowedBalances, inventoryFilterQuery, isLow, movementFor, parseInventoryFilter } from "./meta";

const A = "3f1c2b4a-1111-4222-8333-444455556666";
const B = "3f1c2b4a-1111-4222-8333-777788889999";

describe("movementFor", () => {
  it("signs amounts by action", () => {
    expect(movementFor("used", 3, 10)).toEqual({ reason: "used", delta: -3 });
    expect(movementFor("returned", 2, 10)).toEqual({ reason: "returned", delta: 2 });
    expect(movementFor("lost", 1, 10)).toEqual({ reason: "lost", delta: -1 });
  });
  it("turns a new count into an adjustment", () => {
    expect(movementFor("count", 7, 10)).toEqual({ reason: "adjusted", delta: -3 });
    expect(movementFor("count", 10.5, 10)).toEqual({ reason: "adjusted", delta: 0.5 });
    expect(movementFor("count", 10, 10)).toBeNull();
  });
});

describe("isLow", () => {
  it("compares with the minimum when set", () => {
    expect(isLow({ quantity: 2, min_quantity: 5 })).toBe(true);
    expect(isLow({ quantity: 5, min_quantity: 5 })).toBe(false);
    expect(isLow({ quantity: 0, min_quantity: null })).toBe(false);
  });
});

describe("borrowedBalances", () => {
  it("keeps people who still have items out", () => {
    const balances = borrowedBalances([
      { person_id: A, reason: "borrowed", delta: -3 },
      { person_id: A, reason: "returned", delta: 1 },
      { person_id: B, reason: "borrowed", delta: -1 },
      { person_id: B, reason: "returned", delta: 1 },
      { person_id: B, reason: "used", delta: -5 },
    ]);
    expect([...balances]).toEqual([[A, 2]]);
  });
});

describe("inventory filter", () => {
  it("round-trips", () => {
    const f = parseInventoryFilter({ unit: A, category: "Fasteners", low: "1", q: "bolt" });
    const qs = new URLSearchParams(inventoryFilterQuery(f).slice(1));
    expect(parseInventoryFilter(Object.fromEntries(qs))).toEqual(f);
  });
  it("drops invalid values", () => {
    expect(parseInventoryFilter({ unit: "x", low: "yes" })).toEqual({ unit: null, category: null, low: false, q: "" });
  });
});
