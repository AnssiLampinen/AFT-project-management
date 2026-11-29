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
  parent_task_id, created_by, updated_at,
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

export type FetchTasksOptions = {
  /**
   * Limit to dates in [from, to]: "due" = due date inside it (calendar), "overlap" = any
   * part of start..due inside it, or the single date when only one is set (timeline).
   */
  range?: { from: string; to: string; mode: "due" | "overlap" };
  /** Board: with the default "open" status, also include tasks done since this date (YYYY-MM-DD). */
  doneSince?: string;
};

/**
 * Tasks matching the filter, due soonest first (no due date last).
 * `memberId` is used for the "mine" filter.
 */
export async function fetchTasks(
  supabase: Client,
  filter: TaskFilter,
  memberId: string,
  units: { id: string; parent_id: string | null }[],
  options: FetchTasksOptions = {},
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
  if (filter.status === "open" && options.doneSince) {
    query = query.neq("status", "cancelled").or(`status.neq.done,updated_at.gte.${options.doneSince}`);
  } else if (filter.status === "open") query = query.not("status", "in", `(${CLOSED_STATUSES.join(",")})`);
  else if (filter.status !== "all") query = query.eq("status", filter.status);
  if (filter.unit) query = query.in("unit_id", [...descendantUnitIds(units, filter.unit)]);
  if (filter.milestone) query = query.eq("milestone_id", filter.milestone);
  if (filter.q) query = query.ilike("title", ilikePattern(filter.q));
  const range = options.range;
  if (range?.mode === "due") query = query.gte("due_date", range.from).lte("due_date", range.to);
  if (range?.mode === "overlap") {
    const { from, to } = range;
    query = query.or(
      [
        `and(start_date.lte.${to},due_date.gte.${from})`,
        `and(start_date.is.null,due_date.gte.${from},due_date.lte.${to})`,
        `and(due_date.is.null,start_date.gte.${from},start_date.lte.${to})`,
      ].join(","),
    );
  }

  return query
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(500)
    .then(check)
    .then((rows) => withSubtasks(supabase, rows));
}

/** Dependency pairs among the given tasks (both ends in the list), for the timeline. */
export async function fetchDependencies(supabase: Client, taskIds: string[]) {
  if (!taskIds.length) return [];
  const rows = await supabase
    .from("task_dependencies")
    .select("task_id, depends_on_task_id")
    .in("task_id", taskIds)
    .then(check);
  const ids = new Set(taskIds);
  return rows.filter((r) => ids.has(r.depends_on_task_id));
}

/**
 * Every task connected to `taskId` through dependencies, in both directions and over any
 * number of steps, with the edges between them (for the mini timeline on a task page).
 */
export async function fetchDependencyChain(supabase: Client, taskId: string, maxTasks = 200) {
  const edges = new Map<string, { task_id: string; depends_on_task_id: string }>();
  const ids = new Set([taskId]);
  let frontier = [taskId];
  while (frontier.length && ids.size < maxTasks) {
    const list = frontier.join(",");
    const rows = await supabase
      .from("task_dependencies")
      .select("task_id, depends_on_task_id")
      .or(`task_id.in.(${list}),depends_on_task_id.in.(${list})`)
      .then(check);
    const next: string[] = [];
    for (const r of rows) {
      edges.set(`${r.task_id}>${r.depends_on_task_id}`, r);
      for (const n of [r.task_id, r.depends_on_task_id]) {
        if (!ids.has(n) && ids.size < maxTasks) {
          ids.add(n);
          next.push(n);
        }
      }
    }
    frontier = next;
  }
  if (ids.size === 1) return { tasks: [], edges: [] };
  const tasks = await supabase
    .from("tasks")
    .select(TASK_LIST_SELECT)
    .in("id", [...ids])
    .then(check)
    .then((rows) => withSubtasks(supabase, rows));
  const visible = new Set(tasks.map((t) => t.id));
  return {
    tasks,
    edges: [...edges.values()].filter((e) => visible.has(e.task_id) && visible.has(e.depends_on_task_id)),
  };
}

/** Milestones with a due date in [from, to], for the timeline and calendar. */
export function fetchMilestonesBetween(supabase: Client, from: string, to: string) {
  return supabase
    .from("milestones")
    .select("id, title, due_date, status")
    .gte("due_date", from)
    .lte("due_date", to)
    .neq("status", "cancelled")
    .order("due_date")
    .then(check);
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
