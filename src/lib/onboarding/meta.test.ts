import { describe, expect, it } from "vitest";
import { checklistProgress, scopeLabel, templateFits, unitChain } from "./meta";

const units = [
  { id: "board", parent_id: null },
  { id: "electrical", parent_id: null },
  { id: "battery", parent_id: "electrical" },
  { id: "marketing", parent_id: null },
];
const batteryEngineer = [{ unitId: "battery", positionId: "pos-cell" }];

describe("unitChain", () => {
  it("includes the unit and its ancestors", () => {
    expect([...unitChain(units, "battery")]).toEqual(["battery", "electrical"]);
  });
  it("survives a cycle", () => {
    expect(unitChain([{ id: "a", parent_id: "b" }, { id: "b", parent_id: "a" }], "a").size).toBe(2);
  });
});

describe("templateFits", () => {
  it("fits everyone for team-wide templates", () => {
    expect(templateFits({ unit_id: null, position_id: null }, [], units)).toBe(true);
  });
  it("fits members of the unit and its subteams", () => {
    expect(templateFits({ unit_id: "electrical", position_id: null }, batteryEngineer, units)).toBe(true);
    expect(templateFits({ unit_id: "battery", position_id: null }, batteryEngineer, units)).toBe(true);
    expect(templateFits({ unit_id: "marketing", position_id: null }, batteryEngineer, units)).toBe(false);
  });
  it("fits holders of the position", () => {
    expect(templateFits({ unit_id: "battery", position_id: "pos-cell" }, batteryEngineer, units)).toBe(true);
    expect(templateFits({ unit_id: "battery", position_id: "pos-lead" }, batteryEngineer, units)).toBe(false);
  });
});

describe("scopeLabel", () => {
  it("names who the template is for", () => {
    expect(scopeLabel({ unit: null, position: null })).toBe("Everyone");
    expect(scopeLabel({ unit: { name: "Battery" }, position: null })).toBe("Battery");
    expect(scopeLabel({ unit: { name: "Battery" }, position: { title: "Cell Engineer" } })).toBe("Cell Engineer · Battery");
  });
});

describe("checklistProgress", () => {
  it("counts done steps", () => {
    expect(checklistProgress([{ done_at: "x" }, { done_at: null }, { done_at: null }, { done_at: "y" }])).toEqual({
      done: 2,
      total: 4,
      percent: 50,
    });
    expect(checklistProgress([])).toEqual({ done: 0, total: 0, percent: 0 });
  });
});
