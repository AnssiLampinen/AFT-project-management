import type { PositionNode, UnitNode } from "./tree";

/**
 * One box in the whole-team tree: a lead position (or a team nobody leads) with its team's
 * other positions listed inside, and the teams below it as branches.
 */
export type TreeBox = {
  key: string;
  /** The lead position heading the box; null for a board or a team nobody's position leads. */
  lead: PositionNode | null;
  /** The team the box shows; null for a lead position whose team doesn't exist yet. */
  unit: UnitNode | null;
  /** Positions of `unit` that don't head a branch of their own. */
  members: PositionNode[];
  branches: TreeBox[];
};

/**
 * The whole org as a tree: board positions on top, each lead position opening the team it
 * leads, subteam leads (who sit in the parent team) as branches below their team.
 */
export function buildTreeView(tree: UnitNode[]): TreeBox[] {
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

  const branches = (p: PositionNode) => p.position.is_lead || Boolean(p.position.leads_unit_id && byId.has(p.position.leads_unit_id));

  const unitBox = (unit: UnitNode, lead: PositionNode | null, seen: Set<string>): TreeBox => {
    const next = new Set(seen).add(unit.unit.id);
    return {
      key: lead ? lead.position.id : unit.unit.id,
      lead,
      unit,
      members: unit.positions.filter((p) => !branches(p)),
      branches: [
        ...unit.positions.filter(branches).map((p) => leadBox(p, next)),
        ...unit.children.filter((c) => !ledIds.has(c.unit.id) && !next.has(c.unit.id)).map((c) => unitBox(c, null, next)),
      ],
    };
  };

  const leadBox = (p: PositionNode, seen: Set<string>): TreeBox => {
    const led = p.position.leads_unit_id ? byId.get(p.position.leads_unit_id) : undefined;
    if (led && !seen.has(led.unit.id)) return unitBox(led, p, seen);
    return { key: p.position.id, lead: p, unit: null, members: [], branches: [] };
  };

  // Boards first, then top-level teams nobody leads, so every team is reachable.
  return [
    ...tree.filter((n) => n.unit.kind === "board").map((b) => unitBox(b, null, new Set())),
    ...tree.filter((n) => n.unit.kind !== "board" && !ledIds.has(n.unit.id)).map((n) => unitBox(n, null, new Set())),
  ];
}

/** True when `personId` holds `p`. */
export const holds = (p: PositionNode, personId: string) => p.holders.some((h) => h.person.id === personId);
