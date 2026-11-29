import type { Database } from "@/lib/database.types";

export type TaskStatus = Database["public"]["Enums"]["task_status"];
export type TaskPriority = Database["public"]["Enums"]["task_priority"];
export type MilestoneStatus = Database["public"]["Enums"]["milestone_status"];

export const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  blocked: "Blocked",
  review: "In review",
  done: "Done",
  cancelled: "Cancelled",
};

export const PRIORITY_LABEL: Record<TaskPriority, string> = {
  low: "Low",
  normal: "Normal",
  high: "High",
  urgent: "Urgent",
};

export const MILESTONE_STATUS_LABEL: Record<MilestoneStatus, string> = {
  planned: "Planned",
  active: "Active",
  done: "Done",
  cancelled: "Cancelled",
};

export const CLOSED_STATUSES: readonly TaskStatus[] = ["done", "cancelled"];
export const isClosed = (s: TaskStatus) => CLOSED_STATUSES.includes(s);

/** Tailwind classes for a status pill. */
export const STATUS_TONE: Record<TaskStatus, string> = {
  todo: "bg-muted text-muted-foreground",
  in_progress: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  blocked: "bg-destructive/15 text-destructive",
  review: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  done: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  cancelled: "bg-muted text-muted-foreground line-through",
};

export const PRIORITY_TONE: Record<TaskPriority, string> = {
  low: "text-muted-foreground",
  normal: "text-muted-foreground",
  high: "text-amber-700 dark:text-amber-300",
  urgent: "text-destructive font-semibold",
};

/** Explicit progress wins; otherwise derived from subtasks done / total (cancelled ones don't count). */
export function taskProgress(
  progress: number | null,
  subtasks: readonly { status: TaskStatus }[],
): number | null {
  if (progress !== null) return progress;
  const counted = subtasks.filter((s) => s.status !== "cancelled");
  if (!counted.length) return null;
  return Math.round((counted.filter((s) => s.status === "done").length / counted.length) * 100);
}

export type DueState = "overdue" | "today" | "soon" | null;

/** Due date urgency relative to today (both YYYY-MM-DD). "soon" = within 3 days. */
export function dueState(dueIso: string | null, status: TaskStatus, todayIso: string): DueState {
  if (!dueIso || isClosed(status)) return null;
  if (dueIso < todayIso) return "overdue";
  if (dueIso === todayIso) return "today";
  const days = (Date.parse(`${dueIso}T00:00:00Z`) - Date.parse(`${todayIso}T00:00:00Z`)) / 86_400_000;
  return days <= 3 ? "soon" : null;
}

// ---------------------------------------------------------------------------
// List filters (URL search params)
// ---------------------------------------------------------------------------

export const TASK_VIEWS = ["list", "kanban", "timeline", "calendar"] as const;
export type TaskView = (typeof TASK_VIEWS)[number];

export type TaskFilter = {
  view: TaskView;
  /** "open" (default), "all", or a single status. */
  status: "open" | "all" | TaskStatus;
  unit: string | null;
  milestone: string | null;
  assignee: string | null;
  mine: boolean;
  q: string;
  /** YYYY-MM shown by the calendar, or the first month of the timeline. Null = this month. */
  month: string | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Params = Record<string, string | string[] | undefined>;
const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
const id = (v: string | string[] | undefined) => {
  const s = str(v);
  return s && UUID.test(s) ? s : null;
};

export function parseTaskFilter(params: Params): TaskFilter {
  const view = str(params.view) ?? "";
  const status = str(params.status) ?? "";
  return {
    view: (TASK_VIEWS as readonly string[]).includes(view) ? (view as TaskView) : "list",
    status: status === "all" || status in STATUS_LABEL ? (status as TaskFilter["status"]) : "open",
    unit: id(params.unit),
    milestone: id(params.milestone),
    assignee: id(params.assignee),
    // Default: the member's own tasks. mine=0 shows everyone's.
    mine: str(params.mine) !== "0",
    q: (str(params.q) ?? "").trim().slice(0, 100),
    month: /^\d{4}-(0[1-9]|1[0-2])$/.test(str(params.month) ?? "") ? (str(params.month) as string) : null,
  };
}

/** Query string for a filter, omitting defaults. `overrides` replace fields. */
export function taskFilterQuery(filter: TaskFilter, overrides: Partial<TaskFilter> = {}): string {
  const f = { ...filter, ...overrides };
  const p = new URLSearchParams();
  if (f.view !== "list") p.set("view", f.view);
  if (f.status !== "open") p.set("status", f.status);
  if (f.unit) p.set("unit", f.unit);
  if (f.milestone) p.set("milestone", f.milestone);
  if (f.assignee) p.set("assignee", f.assignee);
  if (!f.mine) p.set("mine", "0");
  if (f.q) p.set("q", f.q);
  if (f.month) p.set("month", f.month);
  const s = p.toString();
  return s ? `?${s}` : "";
}

/** Escape a user search term for a PostgREST ilike pattern inside an or() filter. */
export function ilikePattern(q: string): string {
  return `%${q.replace(/[\\%_,()]/g, (c) => "\\" + c)}%`;
}
