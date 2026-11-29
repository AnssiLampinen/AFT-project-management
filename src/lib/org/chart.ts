import { flattenUnits, type PositionNode, type UnitNode } from "./tree";

export type ChartCard = PositionNode & {
  /** The unit this position leads (opens below it), if any. */
  leads: UnitNode | null;
};

export type ChartRow = {
  /** Unit whose positions this row shows; null for the top row (all board units) and for a pending team. */
  unit: UnitNode | null;
  /** True for the empty row opened from a lead position that doesn't lead a team yet. */
  pending: boolean;
  cards: ChartCard[];
  /** Sub-units nobody's position leads; shown as plain openers so no team is unreachable. */
  unledUnits: UnitNode[];
  /** Slug of the unit opened from this row, if any. */
  openSlug: string | null;
  /** The lead position card that opened this row (null for the top row or an unled team). */
  ledBy: ChartCard | null;
  /** Colour of the team the row's cards belong to (the board's for the top row). */
  color: string | null;
};

/**
 * Org chart rows: the board on top (always shown), then one row per opened team.
 * `openSlugs` is the chain of opened units from the URL; invalid entries are dropped.
 */
export function buildChart(tree: UnitNode[], openSlugs: string[]): ChartRow[] {
  const all = flattenUnits(tree);
  const nodeById = new Map<string, UnitNode>();
  const collect = (nodes: UnitNode[]) => {
    for (const n of nodes) {
      nodeById.set(n.unit.id, n);
      collect(n.children);
    }
  };
  collect(tree);

  const ledIds = new Set<string>();
  for (const { unit } of all) {
    for (const p of nodeById.get(unit.id)!.positions) {
      if (p.position.leads_unit_id && nodeById.has(p.position.leads_unit_id)) {
        ledIds.add(p.position.leads_unit_id);
      }
    }
  }

  const toCards = (positions: PositionNode[]): ChartCard[] =>
    positions.map((p) => ({
      ...p,
      leads: p.position.leads_unit_id ? (nodeById.get(p.position.leads_unit_id) ?? null) : null,
    }));

  const boards = tree.filter((n) => n.unit.kind === "board");
  const rows: ChartRow[] = [
    {
      unit: null,
      cards: toCards(boards.flatMap((b) => b.positions)),
      unledUnits: tree.filter((n) => n.unit.kind !== "board" && !ledIds.has(n.unit.id)),
      openSlug: null,
      ledBy: null,
      pending: false,
      color: boards[0]?.unit.color ?? null,
    },
  ];

  for (const slug of openSlugs) {
    const row = rows[rows.length - 1]!;
    const leadCard = row.cards.find((c) => cardSlug(c) === slug) ?? null;
    if (leadCard && !leadCard.leads) {
      // A lead without a team yet: open an empty row (nothing can be opened below it).
      row.openSlug = slug;
      rows.push({ unit: null, cards: [], unledUnits: [], openSlug: null, ledBy: leadCard, pending: true, color: null });
      break;
    }
    const next = leadCard?.leads ?? row.unledUnits.find((n) => n.unit.slug === slug);
    if (!next) break;
    row.openSlug = slug;
    rows.push({
      unit: next,
      cards: toCards(next.positions),
      unledUnits: next.children.filter((c) => !ledIds.has(c.unit.id)),
      openSlug: null,
      ledBy: leadCard,
      pending: false,
      color: next.unit.color,
    });
  }

  return rows;
}

const PENDING_PREFIX = "lead-";

/**
 * What clicking the card opens: the led unit's slug, or for a lead position with no team yet
 * a placeholder "lead-<position id>". Null for cards that open nothing (they link to the person).
 */
export function cardSlug(card: ChartCard): string | null {
  if (card.leads) return card.leads.unit.slug;
  return card.position.is_lead ? `${PENDING_PREFIX}${card.position.id}` : null;
}

/** URL that opens `slug` at `level` (closing anything deeper), or closes it if already open. */
export function toggleHref(rows: ChartRow[], level: number, slug: string, base = "/org"): string {
  const prefix = rows.slice(0, level).map((r) => r.openSlug).filter((s): s is string => Boolean(s));
  const chain = rows[level]?.openSlug === slug ? prefix : [...prefix, slug];
  // "open=" (empty) closes everything; a bare /org opens the member's own team.
  return `${base}?open=${chain.map(encodeURIComponent).join(",")}`;
}

export function parseOpenParam(value: string | string[] | undefined): string[] {
  if (typeof value !== "string") return [];
  return value
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s))
    .slice(0, 10);
}
