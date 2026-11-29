import { describe, expect, it } from "vitest";
import { buildChart, cardSlug, parseOpenParam, toggleHref } from "./chart";
import { buildOrgTree, type Position, type Unit } from "./tree";

const ts = "2026-01-01T00:00:00Z";
const unit = (id: string, kind: Unit["kind"], parent: string | null = null, sort = 0): Unit => ({
  id, name: id, slug: id, kind, parent_id: parent, description: null, sort_order: sort, color: null,
  created_at: ts, updated_at: ts,
});
const pos = (id: string, unitId: string, leads: string | null = null, sort = 0): Position => ({
  id, unit_id: unitId, title: id, description: null, is_lead: Boolean(leads), sort_order: sort,
  max_holders: null, leads_unit_id: leads, is_default: false, created_at: ts, updated_at: ts,
});

const units = [
  unit("board", "board", null, 0),
  unit("electrical", "team", null, 2),
  unit("battery", "subteam", "electrical", 0),
  unit("data", "subteam", "electrical", 1),
  unit("mechanical", "team", null, 1),
  unit("aero", "team", null, 3), // nobody leads it
];
const positions = [
  pos("captain", "board", null, 0),
  pos("elec-manager", "board", "electrical", 1),
  pos("tech-manager", "board", "mechanical", 2),
  pos("battery-lead", "electrical", "battery", 0),
  pos("electrical-engineer", "electrical", null, 1),
  pos("cell-engineer", "battery"),
  pos("data-engineer", "data"),
];
const tree = buildOrgTree(units, positions, []);

describe("buildChart", () => {
  it("top row shows all board positions and links leads to their units", () => {
    const [top] = buildChart(tree, []);
    expect(top!.cards.map((c) => [c.position.id, c.leads?.unit.id ?? null])).toEqual([
      ["captain", null],
      ["elec-manager", "electrical"],
      ["tech-manager", "mechanical"],
    ]);
  });

  it("offers top-level teams nobody leads so they stay reachable", () => {
    expect(buildChart(tree, [])[0]!.unledUnits.map((n) => n.unit.id)).toEqual(["aero"]);
  });

  it("opens a chain of teams below their leads", () => {
    const rows = buildChart(tree, ["electrical", "battery"]);
    expect(rows.map((r) => r.unit?.unit.id ?? "top")).toEqual(["top", "electrical", "battery"]);
    expect(rows[0]!.openSlug).toBe("electrical");
    expect(rows[1]!.cards.map((c) => c.position.id)).toEqual(["battery-lead", "electrical-engineer"]);
    expect(rows[1]!.unledUnits.map((n) => n.unit.id)).toEqual(["data"]);
    expect(rows[2]!.cards.map((c) => c.position.id)).toEqual(["cell-engineer"]);
    expect(rows[1]!.ledBy?.position.id).toBe("elec-manager");
    expect(rows[2]!.ledBy?.position.id).toBe("battery-lead");
  });

  it("opens an empty pending row for a lead position without a team", () => {
    const t = buildOrgTree(units, [...positions, { ...pos("marketing", "board"), is_lead: true }], []);
    const top = buildChart(t, [])[0]!;
    const card = top.cards.find((c) => c.position.id === "marketing")!;
    expect(cardSlug(card)).toBe("lead-marketing");
    expect(cardSlug(top.cards.find((c) => c.position.id === "captain")!)).toBeNull();
    const rows = buildChart(t, ["lead-marketing", "electrical"]);
    expect(rows.length).toBe(2);
    expect(rows[0]!.openSlug).toBe("lead-marketing");
    expect([rows[1]!.pending, rows[1]!.unit, rows[1]!.ledBy?.position.id]).toEqual([true, null, "marketing"]);
  });

  it("drops units that cannot be opened from the previous row", () => {
    expect(buildChart(tree, ["battery"]).length).toBe(1);
    expect(buildChart(tree, ["electrical", "mechanical"]).length).toBe(2);
  });
});

describe("toggleHref", () => {
  const rows = buildChart(tree, ["electrical", "battery"]);
  it("opens a sibling, closing deeper levels", () => {
    expect(toggleHref(rows, 0, "mechanical")).toBe("/org?open=mechanical");
    expect(toggleHref(rows, 1, "data")).toBe("/org?open=electrical,data");
  });
  it("closes an open unit", () => {
    expect(toggleHref(rows, 0, "electrical")).toBe("/org?open=");
    expect(toggleHref(rows, 1, "battery")).toBe("/org?open=electrical");
  });
});

describe("parseOpenParam", () => {
  it("keeps only slug-shaped values", () => {
    expect(parseOpenParam("electrical,battery")).toEqual(["electrical", "battery"]);
    expect(parseOpenParam("a,<script>,b")).toEqual(["a", "b"]);
    expect(parseOpenParam(undefined)).toEqual([]);
  });
});
