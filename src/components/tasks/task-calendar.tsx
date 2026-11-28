import Link from "next/link";
import { STATUS_LABEL, dueState, type TaskStatus } from "@/lib/tasks/meta";
import type { TaskListItem } from "@/lib/tasks/queries";
import { calendarWeeks, monthOf } from "@/lib/tasks/views";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MAX_IN_CELL = 3;

const CHIP_TONE: Record<TaskStatus, string> = {
  todo: "border-l-muted-foreground",
  in_progress: "border-l-blue-500",
  blocked: "border-l-destructive",
  review: "border-l-amber-500",
  done: "border-l-emerald-500 text-muted-foreground line-through",
  cancelled: "border-l-muted-foreground/40 text-muted-foreground line-through",
};

const dayFmt = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const dayLabel = (iso: string) => dayFmt.format(new Date(`${iso}T00:00:00Z`));

type Milestone = { id: string; title: string; due_date: string | null };

/**
 * Month calendar of due dates. A grid on larger screens; on phones, a list of the days
 * that have something due, since seven columns don't fit.
 */
export function TaskCalendar({
  tasks,
  milestones,
  month,
  today,
}: {
  tasks: TaskListItem[];
  milestones: Milestone[];
  month: string;
  today: string;
}) {
  const weeks = calendarWeeks(month);
  const tasksByDay = groupBy(tasks, (t) => t.due_date);
  const milestonesByDay = groupBy(milestones, (m) => m.due_date);
  const agendaDays = weeks
    .flat()
    .filter((d) => monthOf(d) === month && (tasksByDay.has(d) || milestonesByDay.has(d)));

  return (
    <>
      {/* Phones: agenda */}
      <div className="sm:hidden">
        {agendaDays.length ? (
          <ol className="space-y-4">
            {agendaDays.map((day) => (
              <li key={day} className="space-y-1.5">
                <h2 className={cn("text-sm font-semibold", day === today && "text-primary")}>
                  {dayLabel(day)}
                  {day === today ? " · Today" : null}
                </h2>
                <ul className="divide-y rounded-lg border">
                  {(milestonesByDay.get(day) ?? []).map((m) => (
                    <li key={m.id}>
                      <Link href={`/milestones/${m.id}`} className="flex items-center gap-2 px-3 py-2.5 text-sm">
                        <span aria-hidden="true" className="size-2.5 shrink-0 rotate-45 bg-primary" />
                        <span className="sr-only">Milestone:</span>
                        <span className="font-medium">{m.title}</span>
                      </Link>
                    </li>
                  ))}
                  {(tasksByDay.get(day) ?? []).map((t) => (
                    <li key={t.id}>
                      <Link href={`/tasks/${t.id}`} className="flex items-center gap-2 px-3 py-2.5 text-sm">
                        <span className="min-w-0 flex-1 break-words">{t.title}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">{STATUS_LABEL[t.status]}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        ) : (
          <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
            Nothing due this month.
          </p>
        )}
      </div>

      {/* Larger screens: month grid */}
      <div className="hidden overflow-hidden rounded-lg border sm:block">
        <div className="grid grid-cols-7 border-b bg-muted/50 text-xs font-medium text-muted-foreground">
          {WEEKDAYS.map((d) => (
            <div key={d} className="px-2 py-1.5">
              {d}
            </div>
          ))}
        </div>
        <ol className="grid grid-cols-7">
          {weeks.flat().map((day, i) => {
            const inMonth = monthOf(day) === month;
            const dayTasks = tasksByDay.get(day) ?? [];
            const dayMilestones = milestonesByDay.get(day) ?? [];
            const shown = dayTasks.slice(0, MAX_IN_CELL);
            const hidden = dayTasks.slice(MAX_IN_CELL);
            return (
              <li
                key={day}
                className={cn(
                  "min-h-28 min-w-0 space-y-1 border-b p-1.5",
                  i % 7 !== 6 && "border-r",
                  !inMonth && "bg-muted/30",
                )}
              >
                <p
                  className={cn(
                    "flex size-6 items-center justify-center rounded-full text-xs tabular-nums",
                    !inMonth && "text-muted-foreground",
                    day === today && "bg-primary font-semibold text-primary-foreground",
                  )}
                >
                  <span aria-hidden="true">{Number(day.slice(8))}</span>
                  <span className="sr-only">{dayLabel(day)}</span>
                </p>
                {dayMilestones.map((m) => (
                  <Link
                    key={m.id}
                    href={`/milestones/${m.id}`}
                    title={m.title}
                    className="flex items-center gap-1.5 rounded px-1 py-0.5 text-xs font-medium hover:bg-muted"
                  >
                    <span aria-hidden="true" className="size-2 shrink-0 rotate-45 bg-primary" />
                    <span className="sr-only">Milestone:</span>
                    <span className="truncate">{m.title}</span>
                  </Link>
                ))}
                {shown.map((t) => (
                  <TaskChip key={t.id} task={t} today={today} />
                ))}
                {hidden.length ? (
                  <details className="text-xs">
                    <summary className="cursor-pointer rounded px-1 text-muted-foreground select-none hover:text-foreground">
                      +{hidden.length} more
                    </summary>
                    <div className="mt-1 space-y-1">
                      {hidden.map((t) => (
                        <TaskChip key={t.id} task={t} today={today} />
                      ))}
                    </div>
                  </details>
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>
    </>
  );
}

function TaskChip({ task: t, today }: { task: TaskListItem; today: string }) {
  const overdue = dueState(t.due_date, t.status, today) === "overdue";
  return (
    <Link
      href={`/tasks/${t.id}`}
      title={`${t.title} · ${STATUS_LABEL[t.status]}`}
      className={cn(
        "block truncate rounded border-l-2 bg-muted/60 px-1.5 py-0.5 text-xs hover:bg-muted",
        CHIP_TONE[t.status],
        overdue && "text-destructive",
      )}
    >
      {t.title}
      <span className="sr-only">
        , {STATUS_LABEL[t.status]}
        {overdue ? ", overdue" : ""}
      </span>
    </Link>
  );
}

function groupBy<T>(items: T[], key: (item: T) => string | null): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    if (!k) continue;
    map.set(k, [...(map.get(k) ?? []), item]);
  }
  return map;
}
