import type { PositionNode, UnitNode } from "./tree";

/**
 * One node of the whole-team tree: a position (shown as one card per holder) or a team
 * nobody's position leads (shown as a team card). Children are the team below it.
 */
export type TreeNode = {
  key: string;
  /** The position; null for a team card. */
  position: PositionNode | null;
  /** The unit the position belongs to, or the team itself for a team card. */
  unit: UnitNode;
  /** The team this position leads, if any. */
  leads: UnitNode | null;
  children: TreeNode[];
};

/**
 * The org chart with everything open: board positions on top, each lead position with the
 * team it leads below it, down to the last subteam.
 */
export function buildTreeView(tree: UnitNode[]): TreeNode[] {
  const byId = new Map<string, UnitNode>();
  const collect = (nodes: UnitNode[]) => {
    for (const n of nodes) {
      byId.set(n.unit.id, n);
      collect(n.children);
    }
  };
  collect(tree);

  const ledIds = new Set<string>();
  for (const n of byId.values()) {
    for (const p of n.positions) if (p.position.leads_unit_id && byId.has(p.position.leads_unit_id)) ledIds.add(p.position.leads_unit_id);
  }

  const team = (unit: UnitNode, seen: Set<string>): TreeNode[] => {
    const next = new Set(seen).add(unit.unit.id);
    return [
      ...unit.positions.map((p) => positionNode(p, unit, next)),
      ...unit.children.filter((c) => !ledIds.has(c.unit.id) && !next.has(c.unit.id)).map((c) => teamNode(c, next)),
    ];
  };

  const positionNode = (p: PositionNode, unit: UnitNode, seen: Set<string>): TreeNode => {
    const led = p.position.leads_unit_id ? byId.get(p.position.leads_unit_id) : undefined;
    const open = led && !seen.has(led.unit.id) ? led : null;
    return { key: p.position.id, position: p, unit, leads: open, children: open ? team(open, seen) : [] };
  };

  const teamNode = (unit: UnitNode, seen: Set<string>): TreeNode => ({
    key: unit.unit.id,
    position: null,
    unit,
    leads: null,
    children: team(unit, seen),
  });

  // Board positions first, then top-level teams nobody leads, so every team is reachable.
  return [
    ...tree.filter((n) => n.unit.kind === "board").flatMap((b) => team(b, new Set())),
    ...tree.filter((n) => n.unit.kind !== "board" && !ledIds.has(n.unit.id)).map((n) => teamNode(n, new Set())),
  ];
}

/** True when `personId` holds `p`. */
export const holds = (p: PositionNode, personId: string) => p.holders.some((h) => h.person.id === personId);
