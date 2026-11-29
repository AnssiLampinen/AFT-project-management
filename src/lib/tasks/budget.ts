import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { check } from "@/lib/org/queries";
import { PERSON_COLUMNS } from "@/lib/tasks/queries";

type Client = SupabaseClient<Database>;

export type PersonLite = { id: string; full_name: string; display_name: string | null; avatar_url: string | null };

export type TimeEntry = {
  id: string;
  task_id: string;
  person_id: string;
  worked_on: string;
  hours: number;
  note: string | null;
  person: PersonLite | null;
};

export type CostItem = {
  id: string;
  task_id: string;
  name: string;
  quantity: number;
  estimated_unit_price_eur: number | null;
  actual_unit_price_eur: number | null;
  estimated_total_eur: number | null;
  actual_total_eur: number | null;
  notes: string | null;
};

export type BudgetPart = {
  task_id: string;
  part: {
    id: string;
    name: string;
    status: string;
    sourcing_method: string;
    estimated_total_eur: number | null;
    actual_total_eur: number | null;
    paid_total_eur: number | null;
  } | null;
};

export type BudgetTotals = {
  estimatedHours: number;
  hours: number;
  estimatedCost: number;
  actualCost: number;
};

export type TaskBudget = {
  /** The task itself. */
  own: BudgetTotals;
  /** The task and every subtask below it. */
  total: BudgetTotals;
  /** True when the task has subtasks, so "total" differs from "own" in meaning. */
  hasSubtasks: boolean;
  /** Hours per person over the visible entries in the subtree, most first (task managers see all). */
  byPerson: { person: PersonLite | null; personId: string; hours: number }[];
  /** Visible entries (own, or all for task managers) and cost items on the task itself. */
  entries: TimeEntry[];
  items: CostItem[];
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * What a part cost the team: the price paid, else (unless a partner gave it in kind, which
 * costs nothing) its actual value. Matches partner_value_eur's reading of the prices.
 */
export function partActualCost(p: NonNullable<BudgetPart["part"]>): number {
  if (p.paid_total_eur !== null) return p.paid_total_eur;
  if (p.sourcing_method === "partner_in_kind") return 0;
  return p.actual_total_eur ?? 0;
}

/** Hours and money for a task, with its subtasks rolled up. Cancelled parts don't count. */
export function summariseBudget(input: {
  taskId: string;
  tasks: { id: string; estimated_hours: number | null }[];
  /** Cumulative hours from task_hours(): counts every entry, also ones the viewer can't see. */
  hours: { own: number; total: number };
  entries: TimeEntry[];
  items: CostItem[];
  parts: BudgetPart[];
}): TaskBudget {
  const empty = (): BudgetTotals => ({ estimatedHours: 0, hours: 0, estimatedCost: 0, actualCost: 0 });
  const own = empty();
  const total = empty();
  const add = (taskId: string, key: keyof BudgetTotals, value: number) => {
    total[key] += value;
    if (taskId === input.taskId) own[key] += value;
  };

  for (const t of input.tasks) add(t.id, "estimatedHours", t.estimated_hours ?? 0);
  own.hours = input.hours.own;
  total.hours = input.hours.total;
  for (const i of input.items) {
    add(i.task_id, "estimatedCost", i.estimated_total_eur ?? 0);
    add(i.task_id, "actualCost", i.actual_total_eur ?? 0);
  }
  // A part linked to several tasks in the subtree counts once in the total.
  const seen = new Set<string>();
  for (const { task_id, part } of input.parts) {
    if (!part || part.status === "cancelled") continue;
    const est = part.estimated_total_eur ?? 0;
    const act = partActualCost(part);
    if (task_id === input.taskId) {
      own.estimatedCost += est;
      own.actualCost += act;
    }
    if (seen.has(part.id)) continue;
    seen.add(part.id);
    total.estimatedCost += est;
    total.actualCost += act;
  }

  const people = new Map<string, { person: PersonLite | null; personId: string; hours: number }>();
  for (const e of input.entries) {
    const row = people.get(e.person_id) ?? { person: e.person, personId: e.person_id, hours: 0 };
    row.hours += e.hours;
    people.set(e.person_id, row);
  }

  const tidy = (t: BudgetTotals): BudgetTotals => ({
    estimatedHours: round2(t.estimatedHours),
    hours: round2(t.hours),
    estimatedCost: round2(t.estimatedCost),
    actualCost: round2(t.actualCost),
  });

  return {
    own: tidy(own),
    total: tidy(total),
    hasSubtasks: input.tasks.some((t) => t.id !== input.taskId),
    byPerson: [...people.values()].map((r) => ({ ...r, hours: round2(r.hours) })).sort((a, b) => b.hours - a.hours),
    entries: input.entries.filter((e) => e.task_id === input.taskId),
    items: input.items.filter((i) => i.task_id === input.taskId),
  };
}

/** Loads everything for summariseBudget: the task and all tasks below it. */
export async function fetchTaskBudget(supabase: Client, taskId: string): Promise<TaskBudget> {
  const ids = await supabase
    .rpc("task_subtree_ids", { p_task_id: taskId })
    .then(check)
    .then((rows) => (rows as unknown as string[]) ?? []);
  const subtree = ids.length ? ids : [taskId];

  const [tasks, hours, entries, items, parts] = await Promise.all([
    supabase.from("tasks").select("id, estimated_hours").in("id", subtree).then(check),
    supabase
      .rpc("task_hours", { p_task_id: taskId })
      .then(check)
      .then((rows) => ({ own: Number(rows[0]?.own_hours ?? 0), total: Number(rows[0]?.total_hours ?? 0) })),
    supabase
      .from("time_entries")
      .select(`id, task_id, person_id, worked_on, hours, note, person:people!time_entries_person_id_fkey(${PERSON_COLUMNS})`)
      .in("task_id", subtree)
      .order("worked_on", { ascending: false })
      .order("created_at", { ascending: false })
      .then(check),
    supabase
      .from("task_cost_items")
      .select(
        "id, task_id, name, quantity, estimated_unit_price_eur, actual_unit_price_eur, estimated_total_eur, actual_total_eur, notes",
      )
      .in("task_id", subtree)
      .order("created_at")
      .then(check),
    supabase
      .from("task_parts")
      .select(
        "task_id, part:part_requests(id, name, status, sourcing_method, estimated_total_eur, actual_total_eur, paid_total_eur)",
      )
      .in("task_id", subtree)
      .then(check),
  ]);

  return summariseBudget({ taskId, tasks, hours, entries, items, parts });
}
