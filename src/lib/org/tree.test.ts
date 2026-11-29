import { describe, expect, it } from "vitest";
import { buildOrgTree, flattenPositions, type Holder, type Position, type Unit } from "./tree";

const ts = "2026-01-01T00:00:00Z";
const unit = (id: string, parent: string | null, sort = 0, name = id): Unit => ({
  id, name, slug: id, kind: parent ? "subteam" : "team", parent_id: parent, description: null,
  sort_order: sort, color: null, created_at: ts, updated_at: ts,
});
const position = (id: string, unitId: string, sort = 0): Position => ({
  id, unit_id: unitId, title: id, description: null, is_lead: false, sort_order: sort,
  max_holders: null, leads_unit_id: null, is_default: false, created_at: ts, updated_at: ts,
});
const holder = (positionId: string, name: string, kind: Holder["kind"] = "primary"): Holder => ({
  assignmentId: `${positionId}-${name}`, positionId, kind, startedOn: "2026-01-01",
  person: { id: name, full_name: name, display_name: null, avatar_url: null },
});

describe("buildOrgTree", () => {
  const units = [unit("elec", null, 2), unit("board", null, 0), unit("battery", "elec", 1), unit("data", "elec", 0)];
  const positions = [position("lead", "elec"), position("cell-eng", "battery"), position("chair", "board")];

  it("nests units under parents, sorted by sort_order", () => {
    const tree = buildOrgTree(units, positions, []);
    expect(tree.map((n) => n.unit.id)).toEqual(["board", "elec"]);
    expect(tree[1]!.children.map((n) => n.unit.id)).toEqual(["data", "battery"]);
  });

  it("marks positions without current holders as open and counts them up the tree", () => {
    const tree = buildOrgTree(units, positions, [holder("chair", "Alex")]);
    const [board, elec] = tree;
    expect(board!.positions[0]!.isOpen).toBe(false);
    expect(elec!.positions[0]!.isOpen).toBe(true);
    expect(elec!.openCount).toBe(2); // lead + cell-eng in battery
    expect(board!.openCount).toBe(0);
  });

  it("never marks a default position as open", () => {
    const withDefault = [...positions, { ...positions[0]!, id: "elec-member", is_default: true }];
    const tree = buildOrgTree(units, withDefault, [holder("chair", "Alex")]);
    const member = tree[1]!.positions.find((p) => p.position.id === "elec-member");
    expect(member!.isOpen).toBe(false);
    expect(tree[1]!.openCount).toBe(2);
  });

  it("lists primary holders before secondary", () => {
    const tree = buildOrgTree(units, positions, [holder("chair", "Aino", "secondary"), holder("chair", "Ville")]);
    expect(tree[0]!.positions[0]!.holders.map((h) => h.person.full_name)).toEqual(["Ville", "Aino"]);
  });

  it("treats orphaned units as top level instead of dropping them", () => {
    const tree = buildOrgTree([unit("orphan", "missing")], [], []);
    expect(tree.map((n) => n.unit.id)).toEqual(["orphan"]);
  });

  it("flattens positions depth-first with unit paths", () => {
    const flat = flattenPositions(buildOrgTree(units, positions, []));
    expect(flat.map((p) => [p.position.id, p.unitPath.map((u) => u.id).join("/")])).toEqual([
      ["chair", "board"],
      ["lead", "elec"],
      ["cell-eng", "elec/battery"],
    ]);
  });
});
