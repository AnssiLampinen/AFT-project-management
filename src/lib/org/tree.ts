import type { Database } from "@/lib/database.types";

type Tables = Database["public"]["Tables"];
export type Unit = Tables["units"]["Row"];
export type Position = Tables["positions"]["Row"];
export type AssignmentKind = Database["public"]["Enums"]["assignment_kind"];

export type HolderPerson = {
  id: string;
  full_name: string;
  display_name: string | null;
  avatar_url: string | null;
};

export type Holder = {
  assignmentId: string;
  positionId: string;
  kind: AssignmentKind;
  startedOn: string;
  person: HolderPerson;
};

export type PositionNode = { position: Position; holders: Holder[]; isOpen: boolean };

export type UnitNode = {
  unit: Unit;
  positions: PositionNode[];
  children: UnitNode[];
  /** Open positions in this unit and all sub-units. */
  openCount: number;
};

const bySortThenName = <T extends { sort_order: number }>(name: (x: T) => string) =>
  (a: T, b: T) => a.sort_order - b.sort_order || name(a).localeCompare(name(b));

/** units -> positions -> current holders. A position with no current holder is open. */
export function buildOrgTree(units: Unit[], positions: Position[], holders: Holder[]): UnitNode[] {
  const holdersByPosition = new Map<string, Holder[]>();
  for (const h of holders) {
    const list = holdersByPosition.get(h.positionId) ?? [];
    list.push(h);
    holdersByPosition.set(h.positionId, list);
  }

  const positionsByUnit = new Map<string, PositionNode[]>();
  for (const position of [...positions].sort(bySortThenName((p) => p.title))) {
    const list = positionsByUnit.get(position.unit_id) ?? [];
    const posHolders = (holdersByPosition.get(position.id) ?? []).sort(
      (a, b) =>
        Number(a.kind === "secondary") - Number(b.kind === "secondary") ||
        a.person.full_name.localeCompare(b.person.full_name),
    );
    // A team's default "Member" position is never listed as open: it has no holder limit.
    list.push({ position, holders: posHolders, isOpen: posHolders.length === 0 && !position.is_default });
    positionsByUnit.set(position.unit_id, list);
  }

  const childrenByParent = new Map<string | null, Unit[]>();
  const unitIds = new Set(units.map((u) => u.id));
  for (const unit of units) {
    // Treat units whose parent is missing (e.g. hidden) as top level.
    const key = unit.parent_id && unitIds.has(unit.parent_id) ? unit.parent_id : null;
    const list = childrenByParent.get(key) ?? [];
    list.push(unit);
    childrenByParent.set(key, list);
  }

  const build = (parentId: string | null, seen: Set<string>): UnitNode[] =>
    (childrenByParent.get(parentId) ?? [])
      .filter((u) => !seen.has(u.id))
      .sort(bySortThenName((u) => u.name))
      .map((unit) => {
        const nextSeen = new Set(seen).add(unit.id);
        const children = build(unit.id, nextSeen);
        const unitPositions = positionsByUnit.get(unit.id) ?? [];
        const openCount =
          unitPositions.filter((p) => p.isOpen).length +
          children.reduce((sum, c) => sum + c.openCount, 0);
        return { unit, positions: unitPositions, children, openCount };
      });

  return build(null, new Set());
}

/** Depth-first list of units with their path and depth (for selects and admin lists). */
export function flattenUnits(tree: UnitNode[]): { unit: Unit; path: Unit[]; depth: number }[] {
  const out: { unit: Unit; path: Unit[]; depth: number }[] = [];
  const walk = (nodes: UnitNode[], path: Unit[]) => {
    for (const node of nodes) {
      const p = [...path, node.unit];
      out.push({ unit: node.unit, path: p, depth: path.length });
      walk(node.children, p);
    }
  };
  walk(tree, []);
  return out;
}

export type FlatPosition =PositionNode & { unit: Unit; unitPath: Unit[] };

/** Depth-first list of all positions with their unit path (for list view / open positions). */
export function flattenPositions(tree: UnitNode[]): FlatPosition[] {
  const out: FlatPosition[] = [];
  const walk = (nodes: UnitNode[], path: Unit[]) => {
    for (const node of nodes) {
      const unitPath = [...path, node.unit];
      for (const p of node.positions) out.push({ ...p, unit: node.unit, unitPath });
      walk(node.children, unitPath);
    }
  };
  walk(tree, []);
  return out;
}
