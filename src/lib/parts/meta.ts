import type { Database } from "@/lib/database.types";

export type PartStatus = Database["public"]["Enums"]["part_status"];
export type SourcingMethod = Database["public"]["Enums"]["sourcing_method"];

export const PART_STATUS_LABEL: Record<PartStatus, string> = {
  requested: "Requested",
  sourcing: "Sourcing",
  secured: "Secured",
  ordered: "Ordered",
  received: "Received",
  cancelled: "Cancelled",
};

/** The normal path a request moves along (cancelled is off to the side). */
export const PART_FLOW: readonly PartStatus[] = ["requested", "sourcing", "secured", "ordered", "received"];

export const PART_STATUS_TONE: Record<PartStatus, string> = {
  requested: "bg-muted text-muted-foreground",
  sourcing: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  secured: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  ordered: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  received: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  cancelled: "bg-muted text-muted-foreground line-through",
};

export const SOURCING_LABEL: Record<SourcingMethod, string> = {
  undecided: "Undecided",
  partner_in_kind: "Partner (in kind)",
  partner_discount: "Partner (discount)",
  purchase: "Purchase",
  in_house: "Made in house",
};

export const CLOSED_PART_STATUSES: readonly PartStatus[] = ["received", "cancelled"];
export const isPartClosed = (s: PartStatus) => CLOSED_PART_STATUSES.includes(s);

/** Next step on the normal path, or null at the end / when cancelled. */
export function nextPartStatus(s: PartStatus): PartStatus | null {
  const i = PART_FLOW.indexOf(s);
  return i >= 0 && i < PART_FLOW.length - 1 ? PART_FLOW[i + 1]! : null;
}

const eur = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" });
export const formatEur = (v: number | null) => (v === null ? "–" : eur.format(v));

/** "3", "2.5" — quantities are numeric(12,3). */
export const formatQuantity = (v: number) => String(Number(v.toFixed(3)));

// ---------------------------------------------------------------------------
// List filters (URL search params)
// ---------------------------------------------------------------------------

export const PART_SCOPES = ["waiting", "mine", "all"] as const;
export type PartScope = (typeof PART_SCOPES)[number];

export type PartFilter = {
  /** waiting = I'm the handler, mine = I requested it, all = everyone. */
  scope: PartScope;
  status: "open" | "all" | PartStatus;
  unit: string | null;
  handler: string | null;
  q: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Params = Record<string, string | string[] | undefined>;
const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
const id = (v: string | string[] | undefined) => {
  const s = str(v);
  return s && UUID.test(s) ? s : null;
};

/** `defaultScope` applies when the URL has none ("waiting" for partnership people). */
export function parsePartFilter(params: Params, defaultScope: PartScope): PartFilter {
  const scope = str(params.scope) ?? "";
  const status = str(params.status) ?? "";
  return {
    scope: (PART_SCOPES as readonly string[]).includes(scope) ? (scope as PartScope) : defaultScope,
    status: status === "all" || status in PART_STATUS_LABEL ? (status as PartFilter["status"]) : "open",
    unit: id(params.unit),
    handler: id(params.handler),
    q: (str(params.q) ?? "").trim().slice(0, 100),
  };
}

/** Query string for a filter. The scope is always written so links don't depend on the default. */
export function partFilterQuery(filter: PartFilter, overrides: Partial<PartFilter> = {}): string {
  const f = { ...filter, ...overrides };
  const p = new URLSearchParams({ scope: f.scope });
  if (f.status !== "open") p.set("status", f.status);
  if (f.unit) p.set("unit", f.unit);
  if (f.handler && f.scope !== "waiting") p.set("handler", f.handler);
  if (f.q) p.set("q", f.q);
  return `?${p.toString()}`;
}
