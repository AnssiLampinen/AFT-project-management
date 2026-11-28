"use client";

import * as React from "react";
import Link from "next/link";
import { CornerDownRight, GripVertical, ListChecks } from "lucide-react";
import { moveTask } from "@/app/(app)/tasks/actions";
import { PersonAvatar } from "@/components/person-avatar";
import { personName } from "@/lib/people";
import { STATUS_LABEL, type TaskPriority, type TaskStatus } from "@/lib/tasks/meta";
import { cn } from "@/lib/utils";
import { DueDate, PriorityText } from "./task-bits";

export type BoardTask = {
  id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  parentTitle: string | null;
  unit: { name: string; color: string | null } | null;
  people: { id: string; full_name: string; display_name: string | null; avatar_url: string | null }[];
  subDone: number;
  subTotal: number;
  /** UI hint only; RLS decides on the server. */
  canEdit: boolean;
};

const COLUMN_TONE: Record<TaskStatus, string> = {
  todo: "bg-muted-foreground/50",
  in_progress: "bg-blue-500",
  blocked: "bg-destructive",
  review: "bg-amber-500",
  done: "bg-emerald-500",
  cancelled: "bg-muted-foreground/30",
};

/**
 * Status columns. Drag a card to another column on desktop, or use its "Move to"
 * menu (phones, keyboard). Moves show at once and roll back if the server refuses.
 */
export function KanbanBoard({
  tasks,
  columns,
  today,
}: {
  tasks: BoardTask[];
  columns: readonly TaskStatus[];
  today: string;
}) {
  const [optimistic, applyMove] = React.useOptimistic(
    tasks,
    (state, move: { id: string; status: TaskStatus }) =>
      state.map((t) => (t.id === move.id ? { ...t, status: move.status } : t)),
  );
  const [, startTransition] = React.useTransition();
  const [announce, setAnnounce] = React.useState<{ text: string; error: boolean } | null>(null);
  const [dragging, setDragging] = React.useState<string | null>(null);
  const [over, setOver] = React.useState<TaskStatus | null>(null);

  function move(task: BoardTask, status: TaskStatus) {
    if (task.status === status) return;
    startTransition(async () => {
      applyMove({ id: task.id, status });
      const result = await moveTask(task.id, status);
      setAnnounce(
        result.status === "error"
          ? { text: result.message ?? "Could not move the task.", error: true }
          : { text: `Moved “${task.title}” to ${STATUS_LABEL[status]}.`, error: false },
      );
    });
  }

  function drop(status: TaskStatus) {
    const task = optimistic.find((t) => t.id === dragging);
    setDragging(null);
    setOver(null);
    if (task?.canEdit) move(task, status);
  }

  return (
    <div className="space-y-2">
      <p
        aria-live="polite"
        className={cn("min-h-5 text-sm", announce?.error ? "text-destructive" : "text-muted-foreground")}
      >
        {announce?.text}
      </p>
      <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-4 pb-3 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0">
        {columns.map((status) => {
          const cards = optimistic.filter((t) => t.status === status);
          return (
            <section
              key={status}
              aria-labelledby={`col-${status}`}
              onDragOver={(e) => {
                if (!dragging) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                if (over !== status) setOver(status);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                drop(status);
              }}
              className={cn(
                "flex w-[80vw] max-w-72 shrink-0 snap-start flex-col gap-2 rounded-xl bg-muted/50 p-2 transition-colors lg:w-auto lg:max-w-none",
                over === status && "bg-primary/10 ring-2 ring-primary/40",
              )}
            >
              <h2 id={`col-${status}`} className="flex items-center gap-2 px-1 pt-1 text-sm font-semibold">
                <span aria-hidden="true" className={cn("size-2 rounded-full", COLUMN_TONE[status])} />
                {STATUS_LABEL[status]}
                <span className="ml-auto text-xs font-normal tabular-nums text-muted-foreground">
                  {cards.length}
                </span>
              </h2>
              {cards.length ? (
                <ul className="flex flex-col gap-2">
                  {cards.map((t) => (
                    <BoardCard
                      key={t.id}
                      task={t}
                      today={today}
                      columns={columns}
                      dragging={dragging === t.id}
                      onDragStart={() => setDragging(t.id)}
                      onDragEnd={() => {
                        setDragging(null);
                        setOver(null);
                      }}
                      onMove={(s) => move(t, s)}
                    />
                  ))}
                </ul>
              ) : (
                <p className="rounded-lg border border-dashed px-3 py-6 text-center text-xs text-muted-foreground">
                  {status === "done" ? "Nothing finished lately." : "No tasks."}
                </p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function BoardCard({
  task: t,
  today,
  columns,
  dragging,
  onDragStart,
  onDragEnd,
  onMove,
}: {
  task: BoardTask;
  today: string;
  columns: readonly TaskStatus[];
  dragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onMove: (status: TaskStatus) => void;
}) {
  return (
    <li
      draggable={t.canEdit}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", t.id);
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      className={cn(
        "space-y-2 rounded-lg border bg-card p-3 text-card-foreground shadow-xs",
        t.canEdit && "cursor-grab active:cursor-grabbing",
        dragging && "opacity-50",
      )}
    >
      {t.parentTitle ? (
        <p className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
          <CornerDownRight aria-hidden="true" className="size-3 shrink-0" />
          <span className="truncate">{t.parentTitle}</span>
        </p>
      ) : null}
      <div className="flex gap-1">
        <Link
          href={`/tasks/${t.id}`}
          draggable={false}
          className="min-w-0 flex-1 text-sm font-medium break-words underline-offset-4 hover:underline"
        >
          {t.title}
        </Link>
        {t.canEdit ? (
          <GripVertical aria-hidden="true" className="hidden size-4 shrink-0 text-muted-foreground lg:block" />
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <PriorityText priority={t.priority} />
        <DueDate due={t.due_date} status={t.status} today={today} />
        {t.subTotal ? (
          <span className="inline-flex items-center gap-1 text-xs tabular-nums text-muted-foreground">
            <ListChecks aria-hidden="true" className="size-3.5" />
            {t.subDone}/{t.subTotal}
          </span>
        ) : null}
        {t.unit ? (
          <span className="inline-flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-full bg-muted-foreground"
              style={t.unit.color ? { backgroundColor: t.unit.color } : undefined}
            />
            <span className="truncate">{t.unit.name}</span>
          </span>
        ) : null}
      </div>
      {t.people.length || t.canEdit ? (
        <div className="flex items-center gap-2">
          {t.people.length ? (
            <div className="flex -space-x-2" aria-label={t.people.map(personName).join(", ")}>
              {t.people.slice(0, 3).map((p) => (
                <PersonAvatar key={p.id} person={p} size="sm" className="ring-2 ring-card" />
              ))}
              {t.people.length > 3 ? (
                <span className="flex size-6 items-center justify-center rounded-full bg-muted text-[0.65rem] tabular-nums ring-2 ring-card">
                  +{t.people.length - 3}
                </span>
              ) : null}
            </div>
          ) : null}
          {t.canEdit ? (
            <select
              aria-label={`Move “${t.title}” to`}
              value={t.status}
              onChange={(e) => onMove(e.target.value as TaskStatus)}
              className="ml-auto h-8 max-w-36 rounded-md border bg-background px-2 text-xs focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              {columns.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
              {columns.includes(t.status) ? null : <option value={t.status}>{STATUS_LABEL[t.status]}</option>}
            </select>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
