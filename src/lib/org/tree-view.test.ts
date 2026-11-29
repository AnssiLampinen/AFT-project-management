import { describe, expect, it } from "vitest";
import { buildOrgTree, type Position, type Unit } from "./tree";
import { buildTreeView, type TreeBox } from "./tree-view";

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
  ],
  [],
);

const shape = (b: TreeBox): unknown => ({
  key: b.key,
  members: b.members.map((m) => m.position.id),
  ...(b.branches.length ? { branches: b.branches.map(shape) } : {}),
});

describe("buildTreeView", () => {
  it("nests every team under the position that leads it", () => {
    expect(buildTreeView(tree).map(shape)).toEqual([
      {
        key: "board",
        members: ["captain"],
        branches: [
          {
            key: "elec-manager",
            members: ["electrical-engineer"],
            branches: [{ key: "battery-lead", members: ["cell-engineer"] }],
          },
          { key: "tech-manager", members: [] },
          { key: "ops-lead", members: [] },
        ],
      },
      { key: "aero", members: [] },
    ]);
  });

  it("marks a lead without a team as an empty box", () => {
    const ops = buildTreeView(tree)[0]!.branches.find((b) => b.key === "ops-lead")!;
    expect(ops.unit).toBeNull();
    expect(ops.lead?.position.id).toBe("ops-lead");
  });
});
