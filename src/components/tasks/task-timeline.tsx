"use client";

import * as React from "react";
import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { formatDate } from "@/lib/dates";
import { STATUS_LABEL, taskProgress, type TaskStatus } from "@/lib/tasks/meta";
import type { TaskListItem } from "@/lib/tasks/queries";
import {
  dayPercent,
  dependencyChain,
  shortMonthLabel,
  timelineBar,
  type TimelineBar,
  type TimelineWindow,
} from "@/lib/tasks/views";
import { cn } from "@/lib/utils";

const ROW = 48; // px, must match h-12 on rows

/** Bar colour per status: a light track and a solid fill for the part that is done. */
const TONE: Record<TaskStatus, { fill: string; track: string }> = {
  todo: { fill: "bg-slate-500", track: "bg-slate-500/25" },
  in_progress: { fill: "bg-blue-500", track: "bg-blue-500/25" },
  blocked: { fill: "bg-red-500", track: "bg-red-500/25" },
  review: { fill: "bg-amber-500", track: "bg-amber-500/25" },
  done: { fill: "bg-emerald-500", track: "bg-emerald-500/25" },
  cancelled: { fill: "bg-slate-400", track: "bg-slate-400/20" },
};
const LEGEND: TaskStatus[] = ["todo", "in_progress", "review", "blocked", "done"];

type Row = { task: TaskListItem; bar: TimelineBar };

const endX = (bar: TimelineBar) => (bar.kind === "bar" ? bar.left + bar.width : bar.left);

const dateRange = (t: TaskListItem) =>
  t.start_date && t.due_date
    ? `${formatDate(t.start_date)} – ${formatDate(t.due_date)}`
    : t.due_date
      ? `Due ${formatDate(t.due_date)}`
      : `Starts ${formatDate(t.start_date!)}`;

/**
 * Gantt-style chart: one row per task, a bar from start to due filled as far as the task is
 * done. Kept quiet on purpose: month lines, today and milestones only. Dependency lines appear
 * for the task you hover or focus (its whole chain), so the chart doesn't turn into a web.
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
  const inChain = (id: string) => !chain || id === hovered || chain.upstream.has(id) || chain.downstream.has(id);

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
  // Only the hovered task's chain is drawn.
  const shownLines = chain ? lines.filter((l) => inChain(l.before.id) && inChain(l.after.id)) : [];

  const visibleMilestones = milestones.filter(
    (m): m is typeof m & { due_date: string } => !!m.due_date && m.due_date >= win.start && m.due_date <= win.end,
  );
  const dayCentre = (iso: string) => dayPercent(win, iso) + 50 / win.days;
  const todayIn = today >= win.start && today <= win.end;
  const height = rows.length * ROW;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {LEGEND.map((s) => (
          <span key={s} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className={cn("h-2 w-4 rounded-full", TONE[s].fill)} />
            {STATUS_LABEL[s]}
          </span>
        ))}
        {dependencies.length ? <span className="sm:ml-auto">Hover a task to see what it waits on.</span> : null}
      </div>

      <div className="-mx-4 overflow-x-auto overscroll-x-contain sm:mx-0 sm:rounded-lg sm:border">
        <div className="min-w-[46rem]">
          {/* Header: months, today, milestones */}
          <div className="grid grid-cols-[10rem_1fr] border-b bg-muted/40 sm:grid-cols-[15rem_1fr]">
            <div className="sticky left-0 z-20 flex items-center bg-muted/40 px-3 text-xs font-medium text-muted-foreground backdrop-blur">
              Task
            </div>
            <div className="relative h-14">
              {win.months.map((m) => (
                <span
                  key={m}
                  className="absolute top-0 flex h-7 items-center border-l pl-2 text-xs font-semibold"
                  style={{ left: `${dayPercent(win, `${m}-01`)}%` }}
                >
                  {shortMonthLabel(m)} {m.slice(0, 4)}
                </span>
              ))}
              {todayIn ? (
                <span
                  className="absolute top-1.5 z-10 -translate-x-1/2 rounded-full bg-brand px-1.5 text-[0.65rem] leading-4 font-semibold text-white"
                  style={{ left: `${dayCentre(today)}%` }}
                >
                  Today
                </span>
              ) : null}
              <ul>
                {visibleMilestones.map((m) => (
                  <li
                    key={m.id}
                    className="absolute bottom-1 flex -translate-x-1/2 items-center"
                    style={{ left: `${dayCentre(m.due_date)}%` }}
                  >
                    <Link
                      href={`/milestones/${m.id}`}
                      title={`${m.title} · ${formatDate(m.due_date)}`}
                      className="flex max-w-32 items-center gap-1 rounded px-1 text-[0.7rem] text-muted-foreground hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                    >
                      <span aria-hidden="true" className="size-2 shrink-0 rotate-45 bg-primary" />
                      <span className="truncate">{m.title}</span>
                      <span className="sr-only">, due {formatDate(m.due_date)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Body */}
          <div className="relative">
            <ol className="divide-y divide-border/60">
              {rows.map(({ task, bar }) => {
                const lit = inChain(task.id);
                const progress = taskProgress(task.progress, task.subtasks);
                const done = task.status === "done" ? 100 : (progress ?? 0);
                const late = lateByTask.get(task.id);
                const dates = dateRange(task);
                const tone = TONE[task.status];
                const label = `${task.title} · ${STATUS_LABEL[task.status]} · ${dates}`;
                return (
                  <li
                    key={task.id}
                    onMouseEnter={() => setHovered(task.id)}
                    onMouseLeave={() => setHovered((h) => (h === task.id ? null : h))}
                    className={cn(
                      "grid h-12 grid-cols-[10rem_1fr] transition-opacity sm:grid-cols-[15rem_1fr]",
                      !lit && "opacity-35",
                      (task.id === hovered || task.id === focusId) && "bg-muted/50",
                    )}
                  >
                    <div className="sticky left-0 z-20 flex min-w-0 flex-col justify-center border-r bg-background px-3">
                      <span className="flex min-w-0 items-center gap-1.5">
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
                          className={cn(
                            "truncate text-sm underline-offset-4 hover:underline",
                            task.id === focusId && "font-semibold",
                            task.status === "done" && "text-muted-foreground",
                          )}
                          title={task.title}
                        >
                          {task.title}
                        </Link>
                      </span>
                      <span className="truncate text-xs text-muted-foreground tabular-nums">{dates}</span>
                    </div>
                    <div className="relative">
                      {bar.kind === "bar" ? (
                        <Link
                          href={`/tasks/${task.id}`}
                          tabIndex={-1}
                          aria-hidden="true"
                          title={label}
                          className={cn(
                            "absolute top-1/2 z-10 h-4 min-w-2 -translate-y-1/2 overflow-hidden rounded-full",
                            tone.track,
                            bar.clippedStart && "rounded-l-none",
                            bar.clippedEnd && "rounded-r-none",
                          )}
                          style={{ left: `${bar.left}%`, width: `${bar.width}%` }}
                        >
                          <span className={cn("block h-full", tone.fill)} style={{ width: `${done}%` }} />
                        </Link>
                      ) : (
                        <Link
                          href={`/tasks/${task.id}`}
                          tabIndex={-1}
                          aria-hidden="true"
                          title={label}
                          className={cn("absolute top-1/2 z-10 size-3 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[2px]", tone.fill)}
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

            {/* Overlay: month lines, milestones, today, the hovered chain */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 left-[10rem] sm:left-[15rem]"
            >
              {win.months.slice(1).map((m) => (
                <span
                  key={m}
                  className="absolute inset-y-0 border-l border-border"
                  style={{ left: `${dayPercent(win, `${m}-01`)}%` }}
                />
              ))}
              {visibleMilestones.map((m) => (
                <span
                  key={m.id}
                  className="absolute inset-y-0 border-l border-dashed border-primary/30"
                  style={{ left: `${dayCentre(m.due_date)}%` }}
                />
              ))}
              {todayIn ? (
                <span className="absolute inset-y-0 z-20 w-px bg-brand" style={{ left: `${dayCentre(today)}%` }} />
              ) : null}
              {shownLines.length ? (
                <svg
                  className="absolute inset-0 z-10 size-full overflow-visible"
                  viewBox={`0 0 100 ${height}`}
                  preserveAspectRatio="none"
                >
                  {shownLines.map((l) => {
                    const x1 = endX(rows[l.from]!.bar);
                    const x2 = rows[l.to]!.bar.left;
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
                        strokeWidth={2}
                        className={l.late ? "stroke-destructive" : "stroke-foreground/60"}
                      />
                    );
                  })}
                </svg>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
