import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { check } from "@/lib/org/queries";
import { buildOrgTree, flattenUnits } from "@/lib/org/tree";
import { descendantUnitIds } from "@/lib/people-filter";
import { CLOSED_STATUSES, ilikePattern, type TaskFilter, type TaskStatus } from "./meta";

type Client = SupabaseClient<Database>;

export const PERSON_COLUMNS = "id, full_name, display_name, avatar_url";

/** Columns for task lists and boards. */
export const TASK_LIST_SELECT = `id, title, status, priority, start_date, due_date, progress, unit_id, milestone_id,
  parent_task_id, created_by,
  unit:units(id, name, color),
  milestone:milestones(id, title),
  parent:tasks!parent_task_id(id, title),
  assignees:task_assignees(person:people(${PERSON_COLUMNS}))`;

/**
 * PostgREST may return a self-referencing many-to-one embed (the parent task) as an object
 * or a one-element array depending on how it resolves the hint; accept both.
 */
export function one<T>(v: T | T[] | null | undefined): T | null {
  return Array.isArray(v) ? (v[0] ?? null) : (v ?? null);
}

export function normalizeTask<T extends { parent: unknown }>(row: T) {
  type Parent = T["parent"] extends (infer P)[] ? P : T["parent"];
  return { ...row, parent: one(row.parent as Parent | Parent[] | null) };
}

/**
 * Attach subtask statuses to each task (for "2/5" counts and derived progress).
 * PostgREST cannot embed the reverse side of a self-referencing FK without a
 * computed relationship, so this is a second query.
 */
export async function withSubtasks<T extends { id: string; parent: unknown }>(supabase: Client, rows: T[]) {
  const ids = rows.map((r) => r.id);
  const subs = ids.length
    ? await supabase.from("tasks").select("parent_task_id, status").in("parent_task_id", ids).then(check)
    : [];
  const byParent = new Map<string, { status: TaskStatus }[]>();
  for (const s of subs) {
    if (!s.parent_task_id) continue;
    const list = byParent.get(s.parent_task_id) ?? [];
    list.push({ status: s.status });
    byParent.set(s.parent_task_id, list);
  }
  return rows.map((r) => ({ ...normalizeTask(r), subtasks: byParent.get(r.id) ?? [] }));
}

export type TaskListItem = Awaited<ReturnType<typeof fetchTasks>>[number];

/**
 * Tasks matching the filter, due soonest first (no due date last).
 * `memberId` is used for the "mine" filter.
 */
export async function fetchTasks(
  supabase: Client,
  filter: TaskFilter,
  memberId: string,
  units: { id: string; parent_id: string | null }[],
) {
  const assignee = filter.mine ? memberId : filter.assignee;
  let taskIds: string[] | null = null;
  if (assignee) {
    const rows = await supabase.from("task_assignees").select("task_id").eq("person_id", assignee).then(check);
    taskIds = rows.map((r) => r.task_id);
    if (!taskIds.length) return [];
  }

  let query = supabase.from("tasks").select(TASK_LIST_SELECT);
  if (taskIds) query = query.in("id", taskIds);
  if (filter.status === "open") query = query.not("status", "in", `(${CLOSED_STATUSES.join(",")})`);
  else if (filter.status !== "all") query = query.eq("status", filter.status);
  if (filter.unit) query = query.in("unit_id", [...descendantUnitIds(units, filter.unit)]);
  if (filter.milestone) query = query.eq("milestone_id", filter.milestone);
  if (filter.q) query = query.ilike("title", ilikePattern(filter.q));

  return query
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(500)
    .then(check)
    .then((rows) => withSubtasks(supabase, rows));
}

/** Members for assignee / owner pickers. */
export function fetchActivePeople(supabase: Client) {
  return supabase
    .from("people")
    .select(PERSON_COLUMNS)
    .is("removed_at", null)
    .order("full_name")
    .then(check);
}

export function fetchMilestoneOptions(supabase: Client) {
  return supabase
    .from("milestones")
    .select("id, title, status")
    .order("due_date", { ascending: true, nullsFirst: false })
    .then(check);
}

/** UI hint mirroring can_edit_task() in the database (RLS is the real check). */
export function canEditTask(
  task: { created_by: string | null; assignees: { person: { id: string } | null }[] },
  memberId: string,
  managesTasks: boolean,
): boolean {
  return (
    managesTasks || task.created_by === memberId || task.assignees.some((a) => a.person?.id === memberId)
  );
}

/** Units as picker options, in tree order with their path ("Electrical › Battery"). */
export async function fetchUnitOptions(supabase: Client) {
  const units = await supabase.from("units").select("*").then(check);
  const options = flattenUnits(buildOrgTree(units, [], [])).map(({ unit, path }) => ({
    id: unit.id,
    label: path.map((u) => u.name).join(" › "),
  }));
  return { units, options };
}
