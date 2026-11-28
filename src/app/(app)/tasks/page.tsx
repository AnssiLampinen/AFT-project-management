import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, GanttChart, Kanban, List, Plus } from "lucide-react";
import { NativeSelect } from "@/components/native-select";
import { KanbanBoard, type BoardTask } from "@/components/tasks/kanban-board";
import { TaskCalendar } from "@/components/tasks/task-calendar";
import { TaskList } from "@/components/tasks/task-list";
import { TaskTimeline } from "@/components/tasks/task-timeline";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { can, getMember } from "@/lib/auth/session";
import { Constants } from "@/lib/database.types";
import { todayIso } from "@/lib/dates";
import { personName } from "@/lib/people";
import { STATUS_LABEL, parseTaskFilter, taskFilterQuery, type TaskFilter, type TaskView } from "@/lib/tasks/meta";
import {
  canEditTask,
  fetchActivePeople,
  fetchDependencies,
  fetchMilestoneOptions,
  fetchMilestonesBetween,
  fetchTasks,
  fetchUnitOptions,
  type FetchTasksOptions,
  type TaskListItem,
} from "@/lib/tasks/queries";
import {
  KANBAN_COLUMNS,
  KANBAN_DONE_DAYS,
  TIMELINE_MONTHS,
  addDays,
  addMonths,
  calendarWeeks,
  monthLabel,
  monthOf,
  parseMonth,
  shortMonthLabel,
  timelineWindow,
} from "@/lib/tasks/views";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Tasks" };

const VIEWS: { view: TaskView; label: string; icon: typeof List }[] = [
  { view: "list", label: "List", icon: List },
  { view: "kanban", label: "Board", icon: Kanban },
  { view: "timeline", label: "Timeline", icon: GanttChart },
  { view: "calendar", label: "Calendar", icon: CalendarDays },
];

export default async function TasksPage({ searchParams }: PageProps<"/tasks">) {
  const filter = parseTaskFilter(await searchParams);
  const supabase = await createClient();
  const [member, { units, options: unitOptions }, milestones, people] = await Promise.all([
    getMember(),
    fetchUnitOptions(supabase),
    fetchMilestoneOptions(supabase),
    fetchActivePeople(supabase),
  ]);
  const today = todayIso();
  const month = parseMonth(filter.month, today);
  const timeline = filter.view === "timeline" ? timelineWindow(month) : null;
  const weeks = filter.view === "calendar" ? calendarWeeks(month) : null;
  const range: FetchTasksOptions["range"] = timeline
    ? { from: timeline.start, to: timeline.end, mode: "overlap" }
    : weeks
      ? { from: weeks[0]![0]!, to: weeks.at(-1)![6]!, mode: "due" }
      : undefined;
  const doneSince =
    filter.view === "kanban" ? addDays(today, -KANBAN_DONE_DAYS) : undefined;

  const tasks = await fetchTasks(supabase, filter, member.person.id, units, { range, doneSince });
  const [dependencies, datedMilestones] = await Promise.all([
    timeline ? fetchDependencies(supabase, tasks.map((t) => t.id)) : [],
    range ? fetchMilestonesBetween(supabase, range.from, range.to) : [],
  ]);

  const filtered = taskFilterQuery({ ...filter, view: "list", month: null }) !== "";
  const managesTasks = can(member, "manage_tasks");
  const quick = [
    { label: "Everyone", href: `/tasks${taskFilterQuery(filter, { mine: false, assignee: null })}`, active: !filter.mine },
    { label: "Mine", href: `/tasks${taskFilterQuery(filter, { mine: true, assignee: null })}`, active: filter.mine },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Tasks</h1>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="lg">
            <Link href="/milestones">Milestones</Link>
          </Button>
          <Button asChild size="lg">
            <Link href="/tasks/new">
              <Plus aria-hidden="true" />
              New Task
            </Link>
          </Button>
        </div>
      </div>

      <nav aria-label="Task scope" className="flex gap-1 rounded-lg bg-muted p-1 sm:w-fit">
        {quick.map((q) => (
          <Link
            key={q.label}
            href={q.href}
            aria-current={q.active ? "page" : undefined}
            className={cn(
              "flex-1 rounded-md px-4 py-1.5 text-center text-sm font-medium text-muted-foreground sm:flex-none",
              q.active && "bg-background text-foreground shadow-xs",
            )}
          >
            {q.label}
          </Link>
        ))}
      </nav>

      <nav aria-label="Task views" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="flex w-max min-w-full gap-1 border-b">
          {VIEWS.map(({ view, label, icon: Icon }) => {
            const active = filter.view === view;
            return (
              <li key={view}>
                <Link
                  href={`/tasks${taskFilterQuery(filter, { view, month: null })}`}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "-mb-px flex items-center gap-1.5 border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground",
                    active && "border-primary text-foreground",
                  )}
                >
                  <Icon aria-hidden="true" className="size-4" />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <details className="group rounded-lg border sm:open:pb-0" open={filtered || undefined}>
        <summary className="cursor-pointer list-none px-3 py-2 text-sm font-medium select-none [&::-webkit-details-marker]:hidden">
          Filters{filtered ? " (active)" : ""}
          <span aria-hidden="true" className="ml-1 inline-block transition-transform group-open:rotate-90">
            ›
          </span>
        </summary>
        <form role="search" className="grid gap-3 border-t p-3 sm:grid-cols-2 lg:grid-cols-3">
          {filter.mine ? <input type="hidden" name="mine" value="1" /> : null}
          {filter.view !== "list" ? <input type="hidden" name="view" value={filter.view} /> : null}
          {filter.month ? <input type="hidden" name="month" value={filter.month} /> : null}
          <div className="space-y-1.5">
            <Label htmlFor="q">Search</Label>
            <Input id="q" name="q" type="search" defaultValue={filter.q} placeholder="Task title…" autoComplete="off" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="status">Status</Label>
            <NativeSelect id="status" name="status" defaultValue={filter.status}>
              <option value="open">{filter.view === "kanban" ? "Open + recently done" : "Open (not done)"}</option>
              <option value="all">All</option>
              {Constants.public.Enums.task_status.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="unit">Team</Label>
            <NativeSelect id="unit" name="unit" defaultValue={filter.unit ?? ""}>
              <option value="">All teams</option>
              {unitOptions.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="milestone">Milestone</Label>
            <NativeSelect id="milestone" name="milestone" defaultValue={filter.milestone ?? ""}>
              <option value="">All milestones</option>
              {milestones.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </NativeSelect>
          </div>
          {!filter.mine ? (
            <div className="space-y-1.5">
              <Label htmlFor="assignee">Assignee</Label>
              <NativeSelect id="assignee" name="assignee" defaultValue={filter.assignee ?? ""}>
                <option value="">Anyone</option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {personName(p)}
                  </option>
                ))}
              </NativeSelect>
            </div>
          ) : null}
          <div className="flex items-end gap-2">
            <Button type="submit" size="lg">
              Apply
            </Button>
            {filtered ? (
              <Button asChild variant="ghost" size="lg">
                <Link
                  href={`/tasks${taskFilterQuery({ ...filter, status: "open", unit: null, milestone: null, assignee: null, q: "" })}`}
                >
                  Clear
                </Link>
              </Button>
            ) : null}
          </div>
        </form>
      </details>

      {filter.view === "timeline" || filter.view === "calendar" ? (
        <MonthNav filter={filter} month={month} today={today} />
      ) : (
        <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
          {tasks.length} {tasks.length === 1 ? "task" : "tasks"}
        </p>
      )}

      {filter.view === "kanban" ? (
        <KanbanBoard
          tasks={tasks.filter((t) => t.status !== "cancelled").map((t) => boardTask(t, member.person.id, managesTasks))}
          columns={KANBAN_COLUMNS}
          today={today}
        />
      ) : timeline ? (
        <TaskTimeline
          tasks={tasks}
          dependencies={dependencies}
          milestones={datedMilestones}
          win={timeline}
          today={today}
        />
      ) : filter.view === "calendar" ? (
        <TaskCalendar tasks={tasks} milestones={datedMilestones} month={month} today={today} />
      ) : (
        <TaskList
          tasks={tasks}
          today={today}
          empty={filter.mine ? "Nothing assigned to you. Nice." : "No tasks match. Try other filters."}
        />
      )}
    </div>
  );
}

function boardTask(t: TaskListItem, memberId: string, managesTasks: boolean): BoardTask {
  return {
    id: t.id,
    title: t.title,
    status: t.status,
    priority: t.priority,
    due_date: t.due_date,
    parentTitle: t.parent?.title ?? null,
    unit: t.unit ? { name: t.unit.name, color: t.unit.color } : null,
    people: t.assignees.flatMap((a) => (a.person ? [a.person] : [])),
    subDone: t.subtasks.filter((s) => s.status === "done").length,
    subTotal: t.subtasks.length,
    canEdit: canEditTask(t, memberId, managesTasks),
  };
}

/** Previous / next month links for the timeline and calendar. */
function MonthNav({ filter, month, today }: { filter: TaskFilter; month: string; today: string }) {
  const last = addMonths(month, TIMELINE_MONTHS - 1);
  const label =
    filter.view === "timeline"
      ? `${shortMonthLabel(month)} ${month.slice(0, 4)} – ${shortMonthLabel(last)} ${last.slice(0, 4)}`
      : monthLabel(month);
  const href = (m: string) => `/tasks${taskFilterQuery(filter, { month: m === monthOf(today) ? null : m })}`;
  return (
    <div className="flex items-center gap-2">
      <Button asChild variant="outline" size="icon" aria-label="Previous month">
        <Link href={href(addMonths(month, -1))} scroll={false}>
          <ChevronLeft aria-hidden="true" />
        </Link>
      </Button>
      <Button asChild variant="outline" size="icon" aria-label="Next month">
        <Link href={href(addMonths(month, 1))} scroll={false}>
          <ChevronRight aria-hidden="true" />
        </Link>
      </Button>
      <h2 className="text-base font-semibold tabular-nums" aria-live="polite">
        {label}
      </h2>
      {month !== monthOf(today) ? (
        <Button asChild variant="ghost" size="sm" className="ml-auto">
          <Link href={href(monthOf(today))} scroll={false}>
            This month
          </Link>
        </Button>
      ) : null}
    </div>
  );
}
