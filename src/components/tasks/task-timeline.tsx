"use client";

import * as React from "react";
import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { formatDate } from "@/lib/dates";
import { STATUS_LABEL, taskProgress, type TaskStatus } from "@/lib/tasks/meta";
import type { TaskListItem } from "@/lib/tasks/queries";
import {
  addDays,
  dayPercent,
  dependencyChain,
  shortMonthLabel,
  timelineBar,
  type TimelineBar,
  type TimelineWindow,
} from "@/lib/tasks/views";
import { cn } from "@/lib/utils";

const ROW = 40; // px, must match h-10 on rows

const BAR_TONE: Record<TaskStatus, string> = {
  todo: "bg-muted-foreground",
  in_progress: "bg-blue-500",
  blocked: "bg-destructive",
  review: "bg-amber-500",
  done: "bg-emerald-500",
  cancelled: "bg-muted-foreground/50",
};

type Row = { task: TaskListItem; bar: TimelineBar };

/** x (percent) where a row's task ends / starts, for dependency lines. */
const endX = (bar: TimelineBar) => (bar.kind === "bar" ? bar.left + bar.width : bar.left);
const startX = (bar: TimelineBar) => bar.left;

/**
 * Gantt-style chart: one row per task with dates, bars from start to due, lines for
 * dependencies, and markers for today and milestone deadlines. Scrolls sideways on phones.
 * Hovering (or focusing) a task highlights its whole dependency chain: everything it waits
 * on and everything waiting on it, over any number of steps.
 */
export function TaskTimeline({
  tasks,
  dependencies,
  milestones,
  win,
  today,
  focusId,
}: {
  tasks: TaskListItem[];
  dependencies: { task_id: string; depends_on_task_id: string }[];
  milestones: { id: string; title: string; due_date: string | null }[];
  win: TimelineWindow;
  today: string;
  /** Task to mark as the current one (mini timeline on a task page). */
  focusId?: string;
}) {
  const [hovered, setHovered] = React.useState<string | null>(null);
  const chain = React.useMemo(() => (hovered ? dependencyChain(dependencies, hovered) : null), [dependencies, hovered]);
  const relation = (id: string) =>
    !chain ? null : id === hovered ? "self" : chain.upstream.has(id) ? "up" : chain.downstream.has(id) ? "down" : "none";
  const rows: Row[] = tasks
    .flatMap((task) => {
      const bar = timelineBar(win, task.start_date, task.due_date);
      return bar ? [{ task, bar }] : [];
    })
    .sort((a, b) => a.bar.left - b.bar.left || endX(a.bar) - endX(b.bar));
  if (!rows.length) {
    return (
      <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
        No tasks with dates in this period. Give tasks a start or due date to see them here.
      </p>
    );
  }

  const index = new Map(rows.map((r, i) => [r.task.id, i]));
  const lines = dependencies.flatMap((d) => {
    const from = index.get(d.depends_on_task_id);
    const to = index.get(d.task_id);
    if (from === undefined || to === undefined) return [];
    const before = rows[from]!.task;
    const after = rows[to]!.task;
    const afterStart = after.start_date ?? after.due_date;
    // The task starts before what it depends on is due.
    const late = Boolean(before.due_date && afterStart && afterStart < before.due_date);
    return [{ from, to, late, before, after }];
  });
  const lateByTask = new Map<string, string[]>();
  for (const l of lines) {
    if (l.late) lateByTask.set(l.after.id, [...(lateByTask.get(l.after.id) ?? []), l.before.title]);
  }

  // Monday gridlines.
  const mondays: string[] = [];
  const firstMonday = addDays(win.start, (8 - new Date(`${win.start}T00:00:00Z`).getUTCDay()) % 7);
  for (let d = firstMonday; d <= win.end; d = addDays(d, 7)) mondays.push(d);
  const visibleMilestones = milestones.filter(
    (m): m is typeof m & { due_date: string } => !!m.due_date && m.due_date >= win.start && m.due_date <= win.end,
  );
  const todayIn = today >= win.start && today <= win.end;
  const height = rows.length * ROW;

  return (
    <div className="space-y-2">
      {lines.length ? (
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>Hover a task to see its chain:</span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="h-3 w-1 rounded-full bg-amber-500" />
            it waits on
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="h-3 w-1 rounded-full bg-blue-500" />
            waits on it
          </span>
        </p>
      ) : null}
      <div className="-mx-4 overflow-x-auto overscroll-x-contain sm:mx-0 sm:rounded-lg sm:border">
        <div className="min-w-[46rem]">
          {/* Header: months, milestones */}
          <div className="grid grid-cols-[9rem_1fr] border-b sm:grid-cols-[13rem_1fr]">
            <div className="sticky left-0 z-20 flex items-end bg-background px-3 py-2 text-xs font-medium text-muted-foreground">
              Task
            </div>
            <div className="relative h-8">
              {win.months.map((m) => (
                <span
                  key={m}
                  className="absolute top-0 bottom-0 flex items-center border-l pl-2 text-xs font-medium"
                  style={{ left: `${dayPercent(win, `${m}-01`)}%` }}
                >
                  {shortMonthLabel(m)} {m.slice(0, 4)}
                </span>
              ))}
            </div>
            {visibleMilestones.length ? (
              <>
                <div className="sticky left-0 z-20 bg-background px-3 py-1 text-xs text-muted-foreground">
                  Milestones
                </div>
                <ul className="relative h-7">
                  {visibleMilestones.map((m) => (
                    <li
                      key={m.id}
                      className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
                      style={{ left: `${dayPercent(win, m.due_date) + 50 / win.days}%` }}
                    >
                      <Link
                        href={`/milestones/${m.id}`}
                        title={`${m.title} · ${formatDate(m.due_date)}`}
                        className="flex size-6 items-center justify-center rounded-sm focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                      >
                        <span aria-hidden="true" className="size-3 rotate-45 bg-primary" />
                        <span className="sr-only">
                          Milestone {m.title}, due {formatDate(m.due_date)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </div>

          {/* Body */}
          <div className="relative">
            <ol>
              {rows.map(({ task, bar }) => {
                const rel = relation(task.id);
                const progress = taskProgress(task.progress, task.subtasks);
                const late = lateByTask.get(task.id);
                const dates =
                  task.start_date && task.due_date
                    ? `${formatDate(task.start_date)} – ${formatDate(task.due_date)}`
                    : task.due_date
                      ? `Due ${formatDate(task.due_date)}`
                      : `Starts ${formatDate(task.start_date!)}`;
                return (
                  <li
                    key={task.id}
                    onMouseEnter={() => setHovered(task.id)}
                    onMouseLeave={() => setHovered((h) => (h === task.id ? null : h))}
                    className={cn(
                      "grid h-10 grid-cols-[9rem_1fr] transition-opacity even:bg-muted/30 sm:grid-cols-[13rem_1fr]",
                      rel === "none" && "opacity-30",
                      rel === "self" && "bg-primary/10 even:bg-primary/10",
                    )}
                  >
                    <div
                      className={cn(
                        "sticky left-0 z-20 flex min-w-0 items-center gap-1 border-r border-l-4 border-l-transparent bg-background px-3",
                        rel === "up" && "border-l-amber-500",
                        rel === "down" && "border-l-blue-500",
                        rel === "self" && "border-l-primary",
                        task.id === focusId && "font-semibold",
                      )}
                    >
                      {late ? (
                        <span title={`Starts before ${late.join(", ")} is due`} className="shrink-0 text-destructive">
                          <TriangleAlert aria-hidden="true" className="size-3.5" />
                          <span className="sr-only">Starts before {late.join(", ")} is due.</span>
                        </span>
                      ) : null}
                      <Link
                        href={`/tasks/${task.id}`}
                        onFocus={() => setHovered(task.id)}
                        onBlur={() => setHovered((h) => (h === task.id ? null : h))}
                        aria-current={task.id === focusId ? "page" : undefined}
                        className="truncate text-sm underline-offset-4 hover:underline"
                        title={task.title}
                      >
                        {task.title}
                      </Link>
                    </div>
                    <div className="relative">
                      {bar.kind === "bar" ? (
                        <Link
                          href={`/tasks/${task.id}`}
                          tabIndex={-1}
                          aria-hidden="true"
                          title={`${task.title} · ${STATUS_LABEL[task.status]} · ${dates}`}
                          className={cn(
                            "absolute top-2.5 bottom-2.5 z-10 min-w-1.5 overflow-hidden rounded-full",
                            progress === null ? BAR_TONE[task.status] : "bg-muted-foreground/25",
                            bar.clippedStart && "rounded-l-none",
                            bar.clippedEnd && "rounded-r-none",
                          )}
                          style={{ left: `${bar.left}%`, width: `${bar.width}%` }}
                        >
                          {progress !== null ? (
                            <span
                              className={cn("block h-full", BAR_TONE[task.status])}
                              style={{ width: `${progress}%` }}
                            />
                          ) : null}
                        </Link>
                      ) : (
                        <Link
                          href={`/tasks/${task.id}`}
                          tabIndex={-1}
                          aria-hidden="true"
                          title={`${task.title} · ${STATUS_LABEL[task.status]} · ${dates}`}
                          className={cn(
                            "absolute top-1/2 z-10 size-3 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[2px]",
                            BAR_TONE[task.status],
                          )}
                          style={{ left: `${bar.left}%` }}
                        />
                      )}
                      <span className="sr-only">
                        {STATUS_LABEL[task.status]}, {dates}
                        {progress !== null ? `, ${progress}% done` : ""}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>

            {/* Overlay: gridlines, today, milestones, dependency lines */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 left-[9rem] sm:left-[13rem]"
            >
              {mondays.map((d) => (
                <span
                  key={d}
                  className="absolute inset-y-0 border-l border-border/40"
                  style={{ left: `${dayPercent(win, d)}%` }}
                />
              ))}
              {win.months.slice(1).map((m) => (
                <span key={m} className="absolute inset-y-0 border-l" style={{ left: `${dayPercent(win, `${m}-01`)}%` }} />
              ))}
              {visibleMilestones.map((m) => (
                <span
                  key={m.id}
                  className="absolute inset-y-0 border-l border-dashed border-primary/60"
                  style={{ left: `${dayPercent(win, m.due_date) + 50 / win.days}%` }}
                />
              ))}
              {todayIn ? (
                <span
                  className="absolute inset-y-0 z-20 w-0.5 bg-brand"
                  style={{ left: `${dayPercent(win, today) + 50 / win.days}%` }}
                />
              ) : null}
              {lines.length ? (
                <svg
                  className="absolute inset-0 z-10 size-full overflow-visible"
                  viewBox={`0 0 100 ${height}`}
                  preserveAspectRatio="none"
                >
                  {lines.map((l) => {
                    const lit = !chain || (relation(l.before.id) !== "none" && relation(l.after.id) !== "none");
                    const x1 = endX(rows[l.from]!.bar);
                    const x2 = startX(rows[l.to]!.bar);
                    const y1 = l.from * ROW + ROW / 2;
                    const y2 = l.to * ROW + ROW / 2;
                    // Step right half a day, then down, then across to the dependent task.
                    const bend = Math.max(x1, Math.min(x2, x1 + 50 / win.days));
                    return (
                      <path
                        key={`${l.from}-${l.to}`}
                        d={`M ${x1} ${y1} H ${bend} V ${y2} H ${x2}`}
                        fill="none"
                        vectorEffect="non-scaling-stroke"
                        strokeWidth={chain && lit ? 2.5 : 1.5}
                        className={cn(
                          l.late ? "stroke-destructive" : chain && lit ? "stroke-primary" : "stroke-muted-foreground",
                          !lit && "opacity-20",
                        )}
                      />
                    );
                  })}
                </svg>
              ) : null}
              {lines.map((l) => (
                <span
                  key={`dot-${l.from}-${l.to}`}
                  className={cn(
                    "absolute z-10 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full",
                    l.late ? "bg-destructive" : "bg-muted-foreground",
                  )}
                  style={{ left: `${startX(rows[l.to]!.bar)}%`, top: l.to * ROW + ROW / 2 }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
