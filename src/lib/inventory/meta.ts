import type { Database } from "@/lib/database.types";

export type InventoryReason = Database["public"]["Enums"]["inventory_reason"];

export const REASON_LABEL: Record<InventoryReason, string> = {
  received: "Added stock",
  used: "Used",
  borrowed: "Borrowed",
  returned: "Returned",
  adjusted: "Count corrected",
  lost: "Lost or broken",
};

/** Choices in the "record" form, in display order. "count" sets a new total (an adjustment). */
export const RECORD_ACTIONS = ["used", "borrowed", "returned", "received", "lost", "count"] as const;
export type RecordAction = (typeof RECORD_ACTIONS)[number];

export const RECORD_LABEL: Record<RecordAction, string> = {
  used: "Use",
  borrowed: "Borrow",
  returned: "Return",
  received: "Add stock",
  lost: "Lost / broken",
  count: "Set count",
};

/**
 * The movement to record for a form entry. `amount` is how many (or the new total for
 * "count"). Returns null when nothing would change.
 */
export function movementFor(
  action: RecordAction,
  amount: number,
  current: number,
): { reason: InventoryReason; delta: number } | null {
  switch (action) {
    case "received":
    case "returned":
      return { reason: action, delta: amount };
    case "used":
    case "borrowed":
    case "lost":
      return { reason: action, delta: -amount };
    case "count": {
      const delta = round3(amount - current);
      return delta === 0 ? null : { reason: "adjusted", delta };
    }
  }
}

const round3 = (v: number) => Math.round(v * 1000) / 1000;

/** Below the minimum (when one is set). */
export const isLow = (item: { quantity: number; min_quantity: number | null }) =>
  item.min_quantity !== null && item.quantity < item.min_quantity;

/** Who still has items out: borrowed minus returned per person, only positive balances. */
export function borrowedBalances(
  movements: readonly { person_id: string | null; reason: InventoryReason; delta: number }[],
): Map<string, number> {
  const out = new Map<string, number>();
  for (const m of movements) {
    if (!m.person_id || (m.reason !== "borrowed" && m.reason !== "returned")) continue;
    // borrowed deltas are negative, returned positive: a person's balance is -(sum).
    out.set(m.person_id, round3((out.get(m.person_id) ?? 0) - m.delta));
  }
  for (const [k, v] of out) if (v <= 0) out.delete(k);
  return out;
}

// ---------------------------------------------------------------------------
// List filters (URL search params)
// ---------------------------------------------------------------------------

export type InventoryFilter = {
  unit: string | null;
  category: string | null;
  low: boolean;
  q: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Params = Record<string, string | string[] | undefined>;
const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

export function parseInventoryFilter(params: Params): InventoryFilter {
  const unit = str(params.unit);
  const category = (str(params.category) ?? "").trim().slice(0, 100);
  return {
    unit: unit && UUID.test(unit) ? unit : null,
    category: category || null,
    low: str(params.low) === "1",
    q: (str(params.q) ?? "").trim().slice(0, 100),
  };
}

export function inventoryFilterQuery(filter: InventoryFilter, overrides: Partial<InventoryFilter> = {}): string {
  const f = { ...filter, ...overrides };
  const p = new URLSearchParams();
  // "all" keeps the list from falling back to the member's own team.
  p.set("unit", f.unit ?? "all");
  if (f.category) p.set("category", f.category);
  if (f.low) p.set("low", "1");
  if (f.q) p.set("q", f.q);
  const s = p.toString();
  return s ? `?${s}` : "";
}
