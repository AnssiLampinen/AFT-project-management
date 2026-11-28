import type { Database } from "@/lib/database.types";

export type CompanyStatus = Database["public"]["Enums"]["company_status"];
export type PartnerTier = Database["public"]["Enums"]["partner_tier"];
export type InteractionKind = Database["public"]["Enums"]["interaction_kind"];

export const COMPANY_STATUS_LABEL: Record<CompanyStatus, string> = {
  prospect: "Prospect",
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
// Pipeline filter (?view=&scope=&status=&owner=&q=)
// ---------------------------------------------------------------------------

export const PIPELINE_SCOPES = ["all", "mine", "follow-up"] as const;
export type PipelineScope = (typeof PIPELINE_SCOPES)[number];

export type PipelineFilter = {
  view: "list" | "board";
  scope: PipelineScope;
  /** "active" hides former and declined. */
  status: CompanyStatus | "active" | "all";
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
  const ownerRaw = first(params.owner);
  const owner = ownerRaw && UUID_RE.test(ownerRaw) ? ownerRaw : null;
  const q = (first(params.q) ?? "").trim().slice(0, 100);
  return { view, scope, status, owner, q };
}

export function pipelineFilterQuery(filter: PipelineFilter, overrides: Partial<PipelineFilter> = {}): string {
  const f = { ...filter, ...overrides };
  const p = new URLSearchParams();
  if (f.view !== "list") p.set("view", f.view);
  p.set("scope", f.scope);
  if (f.status !== "active") p.set("status", f.status);
  if (f.owner) p.set("owner", f.owner);
  if (f.q) p.set("q", f.q);
  return `?${p.toString()}`;
}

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
    if (f.status === "active" && (r.status === "former" || r.status === "declined")) return false;
    if (f.status !== "active" && f.status !== "all" && r.status !== f.status) return false;
    if (f.owner && !r.owners.some((o) => o.id === f.owner)) return false;
    if (q && !r.name.toLowerCase().includes(q)) return false;
    return true;
  });
}
