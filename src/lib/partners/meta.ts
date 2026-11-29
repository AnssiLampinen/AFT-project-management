import type { Database } from "@/lib/database.types";

export type CompanyStatus = Database["public"]["Enums"]["company_status"];
export type PartnerTier = Database["public"]["Enums"]["partner_tier"];
export type InteractionKind = Database["public"]["Enums"]["interaction_kind"];

export const COMPANY_STATUS_LABEL: Record<CompanyStatus, string> = {
  prospect: "Not contacted",
  contacted: "Contacted",
  negotiating: "Negotiating",
  partner: "Partner",
  former: "Former",
  declined: "Declined",
};

/** Pipeline order (board columns). */
export const PIPELINE: readonly CompanyStatus[] = ["prospect", "contacted", "negotiating", "partner", "former", "declined"];

export const COMPANY_STATUS_TONE: Record<CompanyStatus, string> = {
  prospect: "bg-muted text-muted-foreground",
  contacted: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200",
  negotiating: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  partner: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  former: "bg-muted text-muted-foreground",
  declined: "bg-muted text-muted-foreground line-through",
};

export const TIER_ORDER: readonly PartnerTier[] = ["main", "gold", "silver", "bronze", "supporter"];

export const TIER_LABEL: Record<PartnerTier, string> = {
  main: "Main Partner",
  gold: "Gold",
  silver: "Silver",
  bronze: "Bronze",
  supporter: "Supporter",
};

export type ContractStatus = Database["public"]["Enums"]["contract_status"];
export type ObligationStatus = Database["public"]["Enums"]["obligation_status"];

export const CONTRACT_STATUS_LABEL: Record<ContractStatus, string> = {
  draft: "Draft",
  sent: "Sent",
  signed: "Signed",
  ended: "Ended",
  cancelled: "Cancelled",
};

export const CONTRACT_STATUS_TONE: Record<ContractStatus, string> = {
  draft: "bg-muted text-muted-foreground",
  sent: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200",
  signed: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  ended: "bg-muted text-muted-foreground",
  cancelled: "bg-muted text-muted-foreground line-through",
};

export const OBLIGATION_STATUS_LABEL: Record<ObligationStatus, string> = {
  todo: "To do",
  done: "Done",
  cancelled: "Cancelled",
};

/** Seasons to offer in a contract form: last season, this one and the next two. */
export function seasonChoices(current: number): number[] {
  return [current - 1, current, current + 1, current + 2];
}

/** Open obligations first (soonest due, undated last), then done/cancelled newest first. */
export function sortObligations<T extends { status: ObligationStatus; due_on: string | null; done_at: string | null }>(
  rows: T[],
): T[] {
  return [...rows].sort((a, b) => {
    const ao = a.status === "todo" ? 0 : 1;
    const bo = b.status === "todo" ? 0 : 1;
    if (ao !== bo) return ao - bo;
    if (ao === 0) return (a.due_on ?? "9999") < (b.due_on ?? "9999") ? -1 : (a.due_on ?? "9999") > (b.due_on ?? "9999") ? 1 : 0;
    return (b.done_at ?? "") < (a.done_at ?? "") ? -1 : (b.done_at ?? "") > (a.done_at ?? "") ? 1 : 0;
  });
}

export const INTERACTION_LABEL: Record<InteractionKind, string> = {
  email: "Email",
  call: "Call",
  meeting: "Meeting",
  other: "Other",
};

/** Season start year for a date: seasons run September–August (mirrors season_of() in SQL). */
export function seasonOf(iso: string): number {
  const [y, m] = iso.split("-").map(Number) as [number, number];
  return m >= 9 ? y : y - 1;
}

/** 2026 → "2026–27". */
export function seasonLabel(start: number): string {
  return `${start}–${String((start + 1) % 100).padStart(2, "0")}`;
}

/** Bare host for display: "https://www.example.com/x" → "example.com". */
export function displayHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

// ---------------------------------------------------------------------------
// Pipeline filter (?view=&scope=&status=&cols=&owner=&q=)
// ---------------------------------------------------------------------------

export const PIPELINE_SCOPES = ["all", "mine", "follow-up"] as const;
export type PipelineScope = (typeof PIPELINE_SCOPES)[number];

export type PipelineFilter = {
  view: "list" | "board";
  scope: PipelineScope;
  /** List view. "active" hides not contacted (own page), former and declined. */
  status: CompanyStatus | "active" | "all";
  /** Board view: the status columns to show (checkboxes). */
  cols: CompanyStatus[];
  owner: string | null;
  q: string;
};

type Params = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parsePipelineFilter(params: Params, defaultScope: PipelineScope): PipelineFilter {
  const view = first(params.view) === "board" ? "board" : "list";
  const scopeRaw = first(params.scope);
  const scope = PIPELINE_SCOPES.find((s) => s === scopeRaw) ?? defaultScope;
  const statusRaw = first(params.status);
  const status =
    statusRaw === "all" ? "all" : (PIPELINE.find((s) => s === statusRaw) ?? "active");
  // The form always sends an empty `cols` so "nothing checked" differs from "not given".
  const colsRaw = params.cols === undefined ? null : [params.cols].flat();
  const cols = colsRaw ? BOARD_STATUSES.filter((s) => colsRaw.includes(s)) : [...ACTIVE];
  const ownerRaw = first(params.owner);
  const owner = ownerRaw && UUID_RE.test(ownerRaw) ? ownerRaw : null;
  const q = (first(params.q) ?? "").trim().slice(0, 100);
  return { view, scope, status, cols, owner, q };
}

/** True when the board shows other columns than the default (contacted, negotiating, partner). */
export const customCols = (cols: readonly CompanyStatus[]) =>
  cols.length !== ACTIVE.length || cols.some((s) => !ACTIVE.includes(s));

export function pipelineFilterQuery(filter: PipelineFilter, overrides: Partial<PipelineFilter> = {}): string {
  const f = { ...filter, ...overrides };
  const p = new URLSearchParams();
  if (f.view !== "list") p.set("view", f.view);
  p.set("scope", f.scope);
  if (f.status !== "active") p.set("status", f.status);
  if (customCols(f.cols)) {
    if (f.cols.length) for (const s of f.cols) p.append("cols", s);
    else p.set("cols", "");
  }
  if (f.owner) p.set("owner", f.owner);
  if (f.q) p.set("q", f.q);
  return `?${p.toString()}`;
}

/** Statuses shown in the default pipeline view. Not contacted companies have their own page. */
export const ACTIVE: readonly CompanyStatus[] = ["contacted", "negotiating", "partner"];

/** Statuses that can be board columns. Former and declined only appear in the list view. */
export const BOARD_STATUSES: readonly CompanyStatus[] = ["prospect", "contacted", "negotiating", "partner"];

type PipelineRow = {
  name: string;
  status: CompanyStatus;
  next_follow_up_on: string | null;
  owners: { id: string }[];
};

/** Apply a pipeline filter in memory (the private rows are few; RLS already limits them). */
export function filterPipeline<T extends PipelineRow>(rows: T[], f: PipelineFilter, me: string, today: string): T[] {
  const q = f.q.toLowerCase();
  return rows.filter((r) => {
    if (f.scope === "mine" && !r.owners.some((o) => o.id === me)) return false;
    if (f.scope === "follow-up" && !(r.next_follow_up_on && r.next_follow_up_on <= today)) return false;
    if (f.view === "board") {
      if (!f.cols.includes(r.status)) return false;
    } else {
      if (f.status === "active" && !ACTIVE.includes(r.status)) return false;
      if (f.status !== "active" && f.status !== "all" && r.status !== f.status) return false;
    }
    if (f.owner && !r.owners.some((o) => o.id === f.owner)) return false;
    if (q && !r.name.toLowerCase().includes(q)) return false;
    return true;
  });
}

// ---------------------------------------------------------------------------
// Value report
// ---------------------------------------------------------------------------

/** First and last day of a season (Sep 1 – Aug 31). */
export function seasonRange(start: number): { from: string; to: string } {
  return { from: `${start}-09-01`, to: `${start + 1}-08-31` };
}

type ReportContract = {
  company: { id: string; name: string } | null;
  tier: PartnerTier;
  status: ContractStatus;
  cash_value_eur: number;
  in_kind_value_eur: number;
};
type ReportPart = { company: { id: string; name: string } | null; partner_value_eur: number | null };

export type ReportRow = { id: string; name: string; cash: number; inKind: number; parts: number; total: number };
export type ReportGroup = { tier: PartnerTier | null; rows: ReportRow[]; cash: number; inKind: number; parts: number; total: number };

const COUNTED: readonly ContractStatus[] = ["signed", "ended"];
const PENDING: readonly ContractStatus[] = ["draft", "sent"];

/**
 * Season value per partner, grouped by tier (best signed tier that season). Signed and
 * ended contracts count; drafts and sent ones are reported separately as "pending".
 * What partners gave through part requests (partner_value_eur) is added to their company; companies with parts
 * but no signed contract land in the `tier: null` group.
 */
export function buildReport(contracts: ReportContract[], parts: ReportPart[]) {
  const rows = new Map<string, ReportRow & { tier: PartnerTier | null }>();
  const row = (c: { id: string; name: string }) => {
    let r = rows.get(c.id);
    if (!r) {
      r = { id: c.id, name: c.name, cash: 0, inKind: 0, parts: 0, total: 0, tier: null };
      rows.set(c.id, r);
    }
    return r;
  };
  let pending = 0;
  for (const k of contracts) {
    if (!k.company) continue;
    if (PENDING.includes(k.status)) {
      pending += k.cash_value_eur + k.in_kind_value_eur;
      continue;
    }
    if (!COUNTED.includes(k.status)) continue;
    const r = row(k.company);
    r.cash += k.cash_value_eur;
    r.inKind += k.in_kind_value_eur;
    if (r.tier === null || TIER_ORDER.indexOf(k.tier) < TIER_ORDER.indexOf(r.tier)) r.tier = k.tier;
  }
  for (const p of parts) {
    if (!p.company || !p.partner_value_eur) continue;
    row(p.company).parts += p.partner_value_eur;
  }
  const round = (n: number) => Math.round(n * 100) / 100;
  for (const r of rows.values()) {
    r.cash = round(r.cash);
    r.inKind = round(r.inKind);
    r.parts = round(r.parts);
    r.total = round(r.cash + r.inKind + r.parts);
  }
  const sum = (list: ReportRow[], key: "cash" | "inKind" | "parts" | "total") => round(list.reduce((s, r) => s + r[key], 0));
  const groups: ReportGroup[] = [...TIER_ORDER, null]
    .map((tier) => {
      const list = [...rows.values()]
        .filter((r) => r.tier === tier)
        .map((r): ReportRow => ({ id: r.id, name: r.name, cash: r.cash, inKind: r.inKind, parts: r.parts, total: r.total }))
        .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
      return { tier, rows: list, cash: sum(list, "cash"), inKind: sum(list, "inKind"), parts: sum(list, "parts"), total: sum(list, "total") };
    })
    .filter((g) => g.rows.length);
  const all = groups.flatMap((g) => g.rows);
  return {
    groups,
    totals: { cash: sum(all, "cash"), inKind: sum(all, "inKind"), parts: sum(all, "parts"), total: sum(all, "total") },
    partners: groups.filter((g) => g.tier !== null).reduce((n, g) => n + g.rows.length, 0),
    pending: round(pending),
  };
}

// ---------------------------------------------------------------------------
// Uncontacted companies
// ---------------------------------------------------------------------------

/** Group companies by field (case-insensitive), fields A–Z, companies without a field last. */
export function groupByField<T extends { name: string; field: string | null }>(rows: T[]) {
  const groups = new Map<string, { field: string | null; companies: T[] }>();
  for (const r of rows) {
    const field = r.field?.trim() || null;
    const key = field ? field.toLowerCase() : "";
    const g = groups.get(key) ?? { field, companies: [] };
    g.companies.push(r);
    groups.set(key, g);
  }
  return [...groups.values()]
    .map((g) => ({ ...g, companies: g.companies.sort((a, b) => a.name.localeCompare(b.name)) }))
    .sort((a, b) => (a.field === null ? 1 : b.field === null ? -1 : a.field.localeCompare(b.field)));
}
