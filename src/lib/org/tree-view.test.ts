import { describe, expect, it } from "vitest";
import { buildOrgTree, type Position, type Unit } from "./tree";
import { buildTreeView, type TreeNode } from "./tree-view";

const ts = "2026-01-01T00:00:00Z";
const unit = (id: string, kind: Unit["kind"], parent: string | null = null, sort = 0): Unit => ({
  id, name: id, slug: id, kind, parent_id: parent, description: null, sort_order: sort, color: null,
  created_at: ts, updated_at: ts,
});
const pos = (id: string, unitId: string, leads: string | null = null, sort = 0, isLead = Boolean(leads)): Position => ({
  id, unit_id: unitId, title: id, description: null, is_lead: isLead, sort_order: sort,
  max_holders: null, leads_unit_id: leads, is_default: false, created_at: ts, updated_at: ts,
});

const tree = buildOrgTree(
  [
    unit("board", "board", null, 0),
    unit("electrical", "team", null, 2),
    unit("battery", "subteam", "electrical", 0),
    unit("mechanical", "team", null, 1),
    unit("aero", "team", null, 3), // nobody leads it
  ],
  [
    pos("captain", "board", null, 0),
    pos("elec-manager", "board", "electrical", 1),
    pos("tech-manager", "board", "mechanical", 2),
    pos("ops-lead", "board", null, 3, true), // lead without a team yet
    pos("battery-lead", "electrical", "battery", 0),
    pos("electrical-engineer", "electrical", null, 1),
    pos("cell-engineer", "battery"),
    pos("aerodynamicist", "aero"),
  ],
  [],
);

const shape = (n: TreeNode): unknown =>
  n.children.length ? { [n.key]: n.children.map(shape) } : n.key;

describe("buildTreeView", () => {
  it("opens every team under the position that leads it", () => {
    expect(buildTreeView(tree).map(shape)).toEqual([
      "captain",
      { "elec-manager": [{ "battery-lead": ["cell-engineer"] }, "electrical-engineer"] },
      "tech-manager",
      "ops-lead",
      { aero: ["aerodynamicist"] },
    ]);
  });

  it("shows a team nobody leads as a team card", () => {
    const aero = buildTreeView(tree).at(-1)!;
    expect(aero.position).toBeNull();
    expect(aero.unit.unit.id).toBe("aero");
  });
});
